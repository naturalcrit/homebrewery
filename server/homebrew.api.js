/* eslint-disable max-lines */
import _                             from 'lodash';
import { model as HomebrewModel }    from './homebrew.model.js';
import express                       from 'express';
import GoogleActions                 from './googleActions.js';
import { hbfm }   from 'marked-hbfm';
import * as yaml                     from 'js-yaml';
import asyncHandler                  from 'express-async-handler';
import { nanoid }                    from 'nanoid';
import { makePatches, applyPatches, stringifyPatches, parsePatch } from '@sanity/diff-match-patch';
import { md5 }                       from 'hash-wasm';
import { splitTextStyleAndMetadata,
		 brewSnippetsToJSON, debugTextMismatch }        from '../shared/helpers.js';
import checkClientVersion            from './middleware/check-client-version.js';
import dbCheck                       from './middleware/dbCheck.js';


const router = express.Router();

import { DEFAULT_BREW, DEFAULT_BREW_LOAD } from './brewDefaults.js';
import Themes from '../themes/themes.json' with { type: 'json' };

import Stream from './eventStreamSource.js';

const isStaticTheme = (renderer, themeName)=>{
	return Themes[renderer]?.[themeName] !== undefined;
};

const migrateSystemsToTags = (brew)=>{
	if(!('systems' in brew) || !Array.isArray(brew.systems) || brew.systems.length === 0) {
		brew.systems = undefined;
		return brew;
	}
	const systemMap = {
		'5e'         : 'system:D&D 5e',
		'4e'         : 'system:D&D 4e',
		'3.5e'       : 'system:D&D 3.5e',
		'Pathfinder' : 'system:Pathfinder 2e'
	};
	const systemTags = brew.systems.map((s)=>systemMap[s]);
	brew.tags = _.uniq([...(brew.tags || []), ...systemTags]);

	brew.systems = undefined;
	return brew;
};

const MAX_TITLE_LENGTH = 100;

const api = {
	homebrewApi : router,
	getId       : (req)=>{
		// Set the id and initial potential google id, where the google id is present on the existing brew.
		let id = req.params.id, googleId = req.body?.googleId;

		// If the id is longer than 12, then it's a google id + the edit id. This splits the longer id up.
		if(id.length > 12) {
			if(id.length >= (33 + 12)) {    // googleId is minimum 33 chars (may increase)
				googleId = id.slice(0, -12);  // current editId is 12 chars
			} else {                        // old editIds used to be 10 chars;
				googleId = id.slice(0, -10);  // if total string is too short, must be old brew
				console.log('Old brew, using 10-char Id');
			}
			id = id.slice(googleId.length);
		}

		// ID Validation Checks
		// Homebrewery ID
		// Typically 12 characters, but the DB shows a range of 7 to 14 characters
		if(!id.match(/^[a-zA-Z0-9-_]{7,14}$/)){
			throw { name: 'ID Error', message: 'Invalid ID', status: 404, HBErrorCode: '11', brewId: id };
		}
		// Google ID
		// Typically 33 characters, old format is 44 - always starts with a 1
		// Managed by Google, may change outside of our control, so any length between 33 and 44 is acceptable
		if(googleId && !googleId.match(/^1(?:[a-zA-Z0-9-_]{32,43})$/)){
			throw { name: 'Google ID Error', message: 'Invalid ID', status: 404, HBErrorCode: '12', brewId: id };
		}

		return { id, googleId };
	},
	//Get array of any of this user's brews tagged with `meta:theme`
	getUsersBrewThemes : async (username)=>{
		if(!username)
			return {};

		const fields = [
			'title',
			'tags',
			'shareId',
			'thumbnail',
			'textBin',
			'text',
			'authors',
			'renderer'
		];

		const userThemes = {};

		const userBrewThemes = await HomebrewModel.getByUser(username, true, fields, { tags: { $in: ['meta:theme', 'meta:Theme'] }});
		const pinnedBrewThemes = await HomebrewModel.getUserPinnedThemes(username);
		const brews = _.uniq(_.concat(userBrewThemes, pinnedBrewThemes));

		for (const brew of brews) {
			userThemes[brew.renderer] ??= {};
			userThemes[brew.renderer][brew.shareId] = {
				name         : brew.title,
				renderer     : brew.renderer,
				baseTheme    : brew.theme,
				baseSnippets : false,
				author       : brew.authors[0],
				path         : brew.shareId,
				thumbnail    : brew.thumbnail || '/assets/naturalCritLogoWhite.svg'
			};
		}

		return userThemes;
	},
	loadBrew : async (id, googleId, account, getAuth, accessType, stubOnly = false, split = true)=>{
		const accessMap = {
			edit  : { editId: id },
			share : { shareId: id },
			admin : { $or: [{ editId: id }, { shareId: id }] }
		};

		// Try to find the document in the Homebrewery database -- if it doesn't exist, that's fine.
		let stub = await HomebrewModel.get(accessMap[accessType])
			.catch((err)=>{
				if(googleId)
					console.warn(`Unable to find document stub for ${accessType}Id ${id}`);
				else
					console.warn(err);
			});
		stub = stub?.toObject();
		googleId ??= stub?.googleId;

		const isOwner   = (accessType == 'edit' && (!stub || stub?.authors?.length === 0)) || stub?.authors?.[0] === account?.username;
		const isAuthor  = stub?.authors?.includes(account?.username);
		const isInvited = stub?.invitedAuthors?.includes(account?.username);

		if(accessType === 'edit' && !(isOwner || isAuthor || isInvited)) {
			const accessError = { name: 'Access Error', status: 401, authors: stub?.authors, brewTitle: stub?.title, shareId: stub?.shareId };
			if(account)
				throw { ...accessError, message: 'User is not an Author', HBErrorCode: '03' };
			else
				throw { ...accessError, message: 'User is not logged in', HBErrorCode: '04' };
		}

		if(stub?.lock && accessType === 'share') {
			throw { HBErrorCode: '51', code: stub.lock.code, message: stub.lock.shareMessage, brewId: stub.shareId, brewTitle: stub.title, brewAuthors: stub.authors };
		}

		// If there's a google id, get it if requesting the full brew or if no stub found yet
		if(googleId && (!stubOnly || !stub)) {
			const auth = isOwner ? getAuth() : undefined;
			const googleBrew = await GoogleActions.getGoogleBrew(auth, googleId, id, accessType)
				.catch((googleError)=>{
					if(googleError.code === 404 || googleError.status === 404)
						throw { ...googleError, HBErrorCode: '02', authors: stub?.authors, account: account?.username };
					else
						throw { ...googleError, HBErrorCode: '01' };
				});

			// Combine the Homebrewery stub with the google brew, or if the stub doesn't exist just use the google brew
			stub = stub ? _.assign({ ...api.excludeStubProps(stub), stubbed: true }, api.excludeGoogleProps(googleBrew)) : googleBrew;
		}

		// If after all of that we still don't have a brew, throw an exception
		if(!stub)
			throw { name: 'BrewLoad Error', message: 'Brew not found', status: 404, HBErrorCode: '05', accessType: accessType, brewId: id };

		// Clean up brew: fill in missing fields with defaults / fix old invalid values
		stub.tags     = stub.tags     || undefined; // Clear empty strings
		stub.renderer = stub.renderer || undefined; // Clear empty strings
		stub = _.defaults(stub, DEFAULT_BREW_LOAD); // Fill in blank fields

		const brew = migrateSystemsToTags(stub);
		split && splitTextStyleAndMetadata(brew);
		return brew;
	},
	getBrew : (accessType, stubOnly = false, split = true)=>{
		// Create middleware with the accessType passed in as part of the scope
		return async (req, res, next)=>{
			// Get relevant IDs for the brew
			let { id, googleId } = api.getId(req);

			const getAuth = ()=>req.account?.googleId ? GoogleActions.authCheck(req.account, res) : undefined;

			req.brew = await api.loadBrew(id, googleId, req.account, getAuth, accessType, stubOnly, split);

			next();
		};
	},
	getCSS : async (req, res)=>{
		const { brew } = req;
		if(!brew?.style) return res.status(404).send('');

		res.set({
			'Cache-Control' : 'no-cache',
			'Content-Type'  : 'text/css'
		});
		return res.status(200).send(brew.style);
	},
	mergeBrewText : (brew)=>{
		let text = brew.text;
		if(brew.style !== undefined) {
			text = `\`\`\`css\n` +
				`${brew.style || ''}\n` +
				`\`\`\`\n\n` +
				`${text}`;
		}
		const metadata = _.pick(brew, ['title', 'description', 'tags', 'renderer', 'theme', 'columns', 'columnGutter', 'license', 'legalAuthors']);
		const snippetsArray = brewSnippetsToJSON('brew_snippets', brew.snippets, null, false).snippets;
		metadata.snippets = snippetsArray.length > 0 ? snippetsArray : undefined;
		metadata.bleedSize = { top: brew?.bleedSize?.top, bottom: brew?.bleedSize?.bottom, inner: brew?.bleedSize?.inner, outer: brew?.bleedSize?.outer };
		metadata.safetySpace = { top: brew?.safetySpace?.top, bottom: brew?.safetySpace?.bottom, outer: brew?.safetySpace?.outer, inner: brew?.safetySpace?.inner };
		metadata.trimSize  = { width: brew?.trimSize?.width, height: brew?.trimSize?.height };

		text = `\`\`\`metadata\n` +
			`${yaml.dump(metadata)}` +
			`\`\`\`\n\n` +
			`${text}`;
		return text;
	},
	getGoodBrewTitle : (text)=>{
		const tokens = hbfm.marked.lexer(text);
		return (tokens.find((token)=>token.type === 'heading' || token.type === 'paragraph')?.text || 'No Title')
			.slice(0, MAX_TITLE_LENGTH);
	},
	excludePropsFromUpdate : (brew)=>{ //Remove props that should not update/overwrite when editing
		return _.omit(brew, ['_id', 'views', 'lastViewed','pinnedByUsers']);
	},
	excludeGoogleProps : (brew)=>{ //Remove props that should not be saved to Google (only stored to Homebrewery stub)
		return _.omit(brew, ['version', 'tags', 'systems', 'published', 'authors', 'invitedAuthors', 'owner', 'views', 'thumbnail']);
	},
	excludeStubProps : (brew)=>{ //Remove props that should not be saved to stub-only brews
		brew.text = brew.textBin = undefined; // Can't use _.omit because this brew is a Mongoose object
		return brew;
	},
	beforeNewSave : (account, brew)=>{
		if(!brew.title) {
			brew.title = api.getGoodBrewTitle(brew.text);
		}

		brew.authors = (account) ? [account.username] : [];
		brew.text = api.mergeBrewText(brew);

		_.defaults(brew, DEFAULT_BREW);

		brew.title = brew.title.trim();
		brew.description = brew.description.trim();
	},
	newGoogleBrew : async (account, brew, res)=>{
		const oAuth2Client = GoogleActions.authCheck(account, res);

		return await GoogleActions.newGoogleBrew(oAuth2Client, api.excludeGoogleProps(brew));
	},
	newBrew : async (req, res)=>{
		const brew = req.body;
		const { saveToGoogle } = req.query;

		delete brew.editId;
		delete brew.shareId;
		delete brew.googleId;

		api.beforeNewSave(req.account, brew);

		let newHomebrew = new HomebrewModel(brew);
		newHomebrew.editId = nanoid(12);
		newHomebrew.shareId = nanoid(12);

		let googleId, saved;
		if(saveToGoogle) {
			googleId = await api.newGoogleBrew(req.account, newHomebrew, res);

			if(!googleId) return;
			newHomebrew = api.excludeStubProps(newHomebrew);
			newHomebrew.googleId = googleId;
		}
		
		saved = await newHomebrew.save()
			.catch((err)=>{
				console.error(err, err.toString(), err.stack);
				throw { name: 'BrewSave Error', message: `Error while creating new brew, ${err.toString()}`, status: 500, HBErrorCode: '06' };
			});
		if(!saved) return;
		saved = saved.toObject();

		res.status(200).send(saved);
	},
	getThemeBundle : async(req, res)=>{
		/*	getThemeBundle: Collects the theme and all parent themes
				returns an object containing an array of css, and an array of snippets, in render order

				req.params.id       : The shareId ( User theme ) or name ( static theme )
				req.params.renderer : The Markdown renderer used for this theme */

		req.params.renderer = _.upperFirst(req.params.renderer);
		let currentTheme;
		const completeStyles   = [];
		const completeSnippets = [];
		let themeName;
		let themeAuthor;

		while (req.params.id) {
			//=== User Themes ===//
			if(!isStaticTheme(req.params.renderer, req.params.id)) {
				await api.getBrew('share')(req, res, ()=>{})
					.catch((err)=>{
						if(err.HBErrorCode == '05')
							err = { ...err, name: 'ThemeLoad Error', message: 'Theme Not Found', HBErrorCode: '09' };
						throw err;
					});

				currentTheme = req.brew;
				if(!currentTheme.tags.some((tag)=>tag === 'meta:theme' || tag === 'meta:Theme'))
					throw { brewId: req.params.id, name: 'Invalid Theme Selected', message: 'Selected theme does not have the meta:theme tag', status: 422, HBErrorCode: '10' };
				themeName   ??= currentTheme.title;
				themeAuthor ??= currentTheme.authors?.[0];

				// If there is anything in the snippets or style members, append them to the appropriate array
				if(currentTheme?.snippets) completeSnippets.push({ name: currentTheme.title, snippets: currentTheme.snippets });
				if(currentTheme?.style) completeStyles.push(`/* From Brew: ${req.protocol}://${req.get('host')}/share/${req.params.id} */\n\n${currentTheme.style}`);

				req.params.id       = currentTheme.theme;
				req.params.renderer = currentTheme.renderer;
			} else {
			//=== Static Themes ===//
				themeName ??= req.params.id;
				const localSnippets = `${req.params.renderer}_${req.params.id}`; // Just log the name for loading on client
				const localStyle    = `@import url(\"/themes/${req.params.renderer}/${req.params.id}/style.css\");`;
				completeSnippets.push(localSnippets);
				completeStyles.push(`/* From Theme ${req.params.id} */\n\n${localStyle}`);

				req.params.id = Themes[req.params.renderer][req.params.id].baseTheme;
			}
		}

		const returnObj = {
			// Reverse the order of the arrays so they are listed oldest parent to youngest child.
			styles   : completeStyles.reverse(),
			snippets : completeSnippets.reverse(),
			name     : themeName,
			author   : themeAuthor
		};

		res.setHeader('Content-Type', 'application/json');
		return res.status(200).send(returnObj);
	},
	updateBrew : async (req, res)=>{
		const brewFromClient = api.excludePropsFromUpdate(req.body);
		const brewFromServer = req.brew;

		if(brewFromServer?.version !== brewFromClient?.version){
			console.log(`Version mismatch on brew ${brewFromClient.editId}`);

			res.setHeader('Content-Type', 'application/json');
			return res.status(409).send(JSON.stringify({ message: `The server version is out of sync with the saved brew. Please save your changes elsewhere, refresh, and try again.` }));
		}

		brewFromServer.text  = brewFromServer.text.normalize('NFC');
		brewFromServer.hash  = await md5(brewFromServer.text);

		if(brewFromServer?.hash !== brewFromClient?.hash) {
			console.log(`Hash mismatch on brew ${brewFromClient.editId}`);
			debugTextMismatch(brewFromClient.text, brewFromServer.text, `edit/${brewFromClient.editId}`);
			res.setHeader('Content-Type', 'application/json');
			return res.status(409).send(JSON.stringify({ message: `The server copy is out of sync with the saved brew. Please save your changes elsewhere, refresh, and try again.` }));
		}

		let result = [];
		try {
			const patches = parsePatch(brewFromClient.patches);
			// Patch to a throwaway variable while parallelizing - we're more concerned with error/no error.
			result = applyPatches(patches, encodeURI(brewFromServer.text));
			const failedPatchCount = result[1].filter((patchApplied)=>!patchApplied).length; //Count how many patches failed to apply
			if(failedPatchCount){
				throw (`Patch failure: ${failedPatchCount}/${result[1].length} did not apply`);
			}
			const patchedText = decodeURI(result[0]);
			if(patchedText !== brewFromClient.text){
				debugTextMismatch(brewFromClient.text, patchedText, `edit/${brewFromClient.editId}`);
				throw ('Patches did not apply cleanly, text mismatch detected');
			}
			// brew.text = applyPatches(patches, brewFromServer.text)[0];
		} catch (err) {
			console.error('Failed to apply patches:', {
				// patches : brewFromClient.patches,
				// result  : result,
				brewId : brewFromClient.editId || 'unknown',
				error  : err
			});
			// While running in parallel, don't throw the error upstream.
			// throw err; // rethrow to preserve the 500 behavior
		}

		let brew = _.assign(brewFromServer, brewFromClient);

		brew             = migrateSystemsToTags(brew);
		brew.title       = brew.title.trim();
		brew.description = brew.description.trim() || '';
		brew.text        = api.mergeBrewText(brew);
		brew.updatedAt   = new Date();
		brew.version     = (brew.version || 1) + 1;
		if(req.account) {
			brew.authors = _.uniq(_.concat(brew.authors, req.account.username));
			brew.invitedAuthors = _.uniq(_.filter(brew.invitedAuthors, (a)=>req.account.username !== a));
		}

		//=====----- Update to or remove from Google Drive -----=========//
		const originalGoogleId = brew.googleId;
		const { saveToGoogle, removeFromGoogle } = req.query;

		if(brew.googleId && removeFromGoogle) {   // If removing from google, remove the brew's googleId
			brew.googleId = undefined;
		}
		else if(!brew.googleId && saveToGoogle) { // If adding to google, create new google document and record the googleId
			brew.googleId = await api.newGoogleBrew(req.account, brew, res);
			if(!brew.googleId) return;
		}
		else if(brew.googleId) {                  // If already on google, update the google brew
			const updated = await GoogleActions.updateGoogleBrew(api.excludeGoogleProps(brew), req.ip);
			if(!updated) return;
		}

		//=====----- Update to Mongo -----=====//
		if(brew.googleId) {
			// If google id exists after above actions, Mongo will store only a stub; exclude non-stub properties from update
			brew = api.excludeStubProps(brew);
		}

		if(brew._id) // if the brew has a stub id, fetch and merge into Mongo stub document
			brew = _.assign(await HomebrewModel.findOne({ _id: brew._id }), brew);
		else		 // if not, create a new Mongo document
			brew = new HomebrewModel(brew);

		const saved = await brew.save()
			.catch((err)=>{
				console.error(err);
				res.status(err.status || 500).send(err.message || 'Unable to save brew to Homebrewery database');
			});

		if(!saved) return;

		if(originalGoogleId && removeFromGoogle) {
			const auth = GoogleActions.authCheck(req.account, res);
			await api.deleteGoogleBrew(originalGoogleId, brew.editId, auth);
		}

		saved.textBin = undefined; // Remove textBin from the saved object to save bandwidth

		Stream.emit('sendUpdate', 'brewUpdated', { time: new Date, shareId: brew.shareId, version: brew.version });

		res.status(200).send(saved);
	},
	removeBrew : async (id, googleId, account, getAuth, ignoreGoogleErrors = false)=>{
		let brew;

		// Delete an orphaned stub if its Google brew doesn't exist
		try {
			brew = await api.loadBrew(id, googleId, account, getAuth, 'edit', false, false);
		} catch (err) {
			// Only if the error code is HBErrorCode '02', that is, Google returned "404 - Not Found"
			if(err.HBErrorCode == '02') {
				console.warn(`No google brew found for id ${googleId}, the stub with id ${id} will be deleted.`);
				await HomebrewModel.deleteOne({ editId: id });
				return;
			}
			throw err;
		}

		const isOwner = account && (brew.authors.length === 0 || brew.authors[0] === account.username);
		// If the user is the owner and the file is saved to google, mark the google brew for deletion
		const shouldDeleteGoogleBrew = googleId && isOwner;

		if(brew._id) {
			brew = _.assign(await HomebrewModel.findOne({ _id: brew._id }), brew);
			if(account) {
				// Remove current user as author
				brew.authors = _.pull(brew.authors, account.username);
			}

			if(brew.authors.length === 0) {
				// Delete brew if there are no authors left
				await HomebrewModel.deleteOne({ _id: brew._id })
					.catch((err)=>{
						console.error(err);
						throw { name: 'BrewDelete Error', message: 'Error while removing', status: 500, HBErrorCode: '07', brewId: brew._id };
					});
			} else {
				if(shouldDeleteGoogleBrew) {
					// When there are still authors remaining, we delete the google brew but store the full brew in the Homebrewery database
					brew.googleId = undefined;
				}
				brew.markModified('authors'); //Mongo will not properly update arrays without markModified()
				await brew.save()
					.catch((err)=>{
						throw { name: 'BrewAuthorDelete Error', message: err, status: 500, HBErrorCode: '08', brewId: brew._id };
					});
			}
		}
		if(shouldDeleteGoogleBrew)
			await api.deleteGoogleBrew(googleId, brew.editId, getAuth())
			.catch((err)=>{
				if(!ignoreGoogleErrors) throw err;
				console.warn(`Failed to delete Google brew with id ${googleId} for shareId ${brew.shareId}:`, err);
			});
	},
	deleteGoogleBrew : async (id, editId, auth)=>{
		await GoogleActions.deleteGoogleBrew(auth, id, editId);
		return true;
	},
	deleteBrew : async (req, res, next)=>{
		const { id, googleId } = api.getId(req);
		const getAuth = ()=>req.account?.googleId ? GoogleActions.authCheck(req.account, res) : undefined;

		await api.removeBrew(id, googleId, req.account, getAuth);
		res.status(204).send();
	},
	deleteUserBrews : async (username, account)=>{
		const brews = await HomebrewModel.getByUser(
			username,
			true,
			['googleId', 'editId', 'shareId']
		);

		const getAuth = ()=>account?.googleId ? GoogleActions.authCheck(account, undefined, false) : undefined;

		for (const brew of brews) {
			try{
				await api.removeBrew(brew.editId, brew.googleId, account, getAuth, true);
			} catch (err) {
				console.error(`Failed to delete brew with shareId ${brew.shareId}:`, err);

				return {
					success  : false,
					brewId   : brew.shareId,
					googleId : brew.googleId || null
				};
			}
		}
		return {success : true};
	}
};

router.use(dbCheck);

router.post('/api', checkClientVersion, asyncHandler(api.newBrew));
router.put('/api/:id', checkClientVersion, asyncHandler(api.getBrew('edit', false)), asyncHandler(api.updateBrew)); //alt endpoint, unused
router.put('/api/update/:id', checkClientVersion, asyncHandler(api.getBrew('edit', false)), asyncHandler(api.updateBrew));
router.delete('/api/:id', checkClientVersion, asyncHandler(api.deleteBrew)); //alt endpoint, unused
router.get('/api/remove/:id', checkClientVersion, asyncHandler(api.deleteBrew));
router.get('/api/theme/:renderer/:id', asyncHandler(api.getThemeBundle));

export default api;
