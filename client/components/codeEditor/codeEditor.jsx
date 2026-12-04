/* eslint max-lines: ["error", { "max": 455 }] */
import './codeEditor.less';
import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import _ from 'lodash';

import {
	EditorView,
	keymap,
	lineNumbers,
	highlightActiveLineGutter,
	highlightActiveLine,
	scrollPastEnd,
	Decoration,
	drawSelection,
	dropCursor,
	rectangularSelection,
	crosshairCursor,
} from '@codemirror/view';
import { EditorState, Compartment, StateEffect, StateField } from '@codemirror/state';
import {
	unfoldAll as unfoldAllCmd,
	foldGutter,
	foldKeymap,
	foldEffect,
	syntaxHighlighting,
} from '@codemirror/language';
import { defaultKeymap, history, undo, redo, undoDepth, redoDepth } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { css } from '@codemirror/lang-css';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { html } from '@codemirror/lang-html';
const codeLanguages = [
	{ name: 'JavaScript', support: javascript() },
	{ name: 'CSS', support: css() },
	{ name: 'HTML', support: html() },
];

import { autocompleteEmoji } from './extensions/autocompleteEmoji.js';
import { searchKeymap, search, openSearchPanel } from '@codemirror/search';
import { closeBrackets } from '@codemirror/autocomplete';

const autoCloseBrackets = closeBrackets({ brackets: ['()', '[]', '{{}}'] });

import defaultCM5Theme from '@themes/codeMirror/default.js';
import darkbrewery from '@themes/codeMirror/darkbrewery.js';
import cm5Themes from 'codemirror-5-themes';

const themes = { default: defaultCM5Theme, ...cm5Themes, darkbrewery };
const themeCompartment = new Compartment();
const highlightCompartment = new Compartment();
const settingsCompartment = new Compartment();

import { generalKeymap, markdownKeymap, cssKeymap, formatCSS } from './extensions/customKeyMaps.js';
import foldOnPages from './extensions/customFolding.js';
import { customHighlightStyle, customHighlightPlugin } from './extensions/customHighlight.js';
import { legacyCustomHighlightStyle } from './extensions/legacyCustomHighlight.js';

const PAGEBREAK_REGEX_V3 = /^(?=\\page(?:break)?(?: *{[^\n{}]*})?$)/m;

const flashCursorLineEffect = StateEffect.define();

const flashCursorLineField = StateField.define({
	create() {
		return Decoration.none;
	},
	update(decorations, transitionState) {
		const effect = transitionState.effects.find(e=>e.is(flashCursorLineEffect));
		if(!effect) return decorations;

		const pos = effect.value;
		if(pos == null) return Decoration.none;
		
		const line = transitionState.state.doc.lineAt(pos);

		return Decoration.set([
			Decoration.line({ class : 'sourceMoveFlash'	}).range(line.from)
		]);
	},
	provide : (decorationSet)=>EditorView.decorations.from(decorationSet)
});

const createSettingsExtensions = (settings)=>[
	settings.autoCloseBrackets && [autoCloseBrackets],
	settings.lineNumbers       && [lineNumbers()],
	settings.activeLineShading && [highlightActiveLine(), highlightActiveLineGutter()],
	settings.fontSize          && [EditorView.theme({
		'&, .cm-content' : {fontSize : `${settings.fontSize || 1}em`}
	})],
].filter(Boolean);

const highlightExtension = {
	'V3'        : syntaxHighlighting(customHighlightStyle),
	'legacy'    : syntaxHighlighting(legacyCustomHighlightStyle)
};

const CodeEditor = forwardRef(
	(
		{
			language = '',
			tab = 'brewText',
			value = '',
			onChange = ()=>{},
			onCursorChange = ()=>{},
			onViewChange = ()=>{},
			onThemeChange = ()=>{},
			editorTheme = 'default',
			style,
			renderer,
			settings = {}
		},
		ref,
	)=>{
		const editorRef = useRef(null); // the div that holds codeMirror view instance
		const viewRef   = useRef(null); // the codeMirror view instance
		const docsRef   = useRef({});   // holds the state of each tab so we can switch between them without losing state
		const tabRef    = useRef(tab);  // holds the current tab so we can save the state of the previous tab when switching
		const scrollRef = useRef({});	// holds the scroll position of each tab so we can restore it when switching back
		const pageMap   = useRef([]);   // holds the starting position of each page so we can scroll to them and find the current page

		const recomputePages = (doc)=>{
			if(tab !== 'brewText') return;
			const pages = [0];

			for (let i = 1; i <= doc.lines; i++) {
				const line = doc.line(i);
				if(PAGEBREAK_REGEX_V3.test(line.text))
					pages.push(line.from);
			}

			pageMap.current = pages;
		};

		const findPageFromPos = (pos)=>{
			const index = pageMap.current.findIndex((p)=> p > pos);
			return index >= 0 ? index : pageMap.current.length;
		};

		const foldAll = (view = viewRef.current)=>{
			if(!view) return false;

			const doc = view.state.doc;
			const pages = pageMap.current;

			const effects = pages.map((start, i)=>{
				const next = pages[i + 1] || doc.length;
				const from = i ? doc.line(doc.lineAt(start).number + 1).from : 0;
				const to = doc.line(doc.lineAt(next).number).from - 1;

				return to > from ? foldEffect.of({ from, to }) : null;
			}).filter(Boolean);

			view.dispatch({ effects });
			return true;
		};

		const unfoldAll = (view = viewRef.current)=>{
			if(!view) return false;

			view.dispatch(unfoldAllCmd(view));
			return true;
		};

		const createExtensions = ()=>{
			const setEventListeners = EditorView.updateListener.of((update)=>{
				if(update.docChanged) {
					recomputePages(update.state.doc);
					onChange(update.state.doc.toString());
				}
				if(update.selectionSet) {
					const pos = update.state.selection.main.head;
					const page = findPageFromPos(pos);
					onCursorChange(page);
				}
			});

			const languageExtension = language === 'css' ? css() : [markdown({ base: markdownLanguage, codeLanguages }), html({ autoCloseTags: true })];
			const themeExtension = themes[editorTheme] || themes['default'];

			return [
				EditorView.lineWrapping,
				setEventListeners,
				languageExtension,
				settingsCompartment.of(createSettingsExtensions(settings)),
				scrollPastEnd(),
				search(),
				history(), //allows for undo and redo
				...(tab !== 'brewStyles' ? [autocompleteEmoji] : []),

				//folding
				foldOnPages,
				foldGutter({
					openText   : '▾',
					closedText : '▸'
				}),

				//highlights
				highlightCompartment.of([customHighlightPlugin(renderer, tab, settings), highlightExtension[renderer] ?? []]),
				themeCompartment.of(themeExtension),

				//keyboard shortcut
				keymap.of([...defaultKeymap, foldKeymap, ...searchKeymap]),
				generalKeymap(foldAll, unfoldAll),
				...(tab === 'brewStyles' ? [cssKeymap] : [markdownKeymap]),

				//multiple cursors and selections
				drawSelection(),
				rectangularSelection(),
				crosshairCursor(),
				EditorState.allowMultipleSelections.of(true),
				dropCursor(),
				flashCursorLineField,
			];
		};

		// Initialize the editor when the component mounts
		useEffect(()=>{
			if(!editorRef.current) return;

			const view = viewRef.current = new EditorView({
				parent : editorRef.current,
				state  : EditorState.create({
					doc        : value,
					extensions : createExtensions(),
				})
			});

			recomputePages(view.state.doc);

			// While scrolling, update parent with scroll position every 200ms
			const handleScroll = _.throttle(()=>{
				const top = view.scrollDOM.scrollTop;
				scrollRef.current[tabRef.current] = top;
				const page = findPageFromPos(view.lineBlockAtHeight(top).from);
				onViewChange(page);
			}, 200);

			view.scrollDOM.addEventListener('scroll', handleScroll);

			return ()=>{
				handleScroll.cancel();
				view.scrollDOM.removeEventListener('scroll', handleScroll);
				view.destroy();
			};
		}, []);

		// When the tab selection changes, save the current tab and load the tab
		useEffect(()=>{
			if(!viewRef.current || tabRef.current === tab) return;

			docsRef.current[tabRef.current] = viewRef.current.state; // Save current tab state

			const nextState = docsRef.current[tab] ??				 // Load new tab state
			 	EditorState.create({
					doc        : value,
					extensions : createExtensions(),
				});

			viewRef.current.setState(nextState);

			if(scrollRef.current[tab] != null)
				requestAnimationFrame(()=>{
					viewRef.current.scrollDOM.scrollTop = scrollRef.current[tab];
				});

			tabRef.current = tab;
			viewRef.current.focus();
		}, [tab]);

		useEffect(()=>{
			const view = viewRef.current;
			if(!view) return;

			const current = view.state.doc.toString();
			if(value !== current) {
				view.dispatch({
					changes : { from: 0, to: current.length, insert: value },
				});
			}
		}, [value]);

		useEffect(()=>{
			//rebuild theme extension on theme change
			const view = viewRef.current;
			if(!view) return;

			const themeExtension = themes[editorTheme] || themes['default'];

			view.dispatch({
				effects : themeCompartment.reconfigure(themeExtension),
			});

			const isDark = view.state.facet(EditorView.darkTheme);
			onThemeChange(isDark);
		}, [editorTheme, tab]);

		//rebuild syntax highlight when changing tab or renderer
		useEffect(()=>{
			const view = viewRef.current;
			if(!view) return;

			view.dispatch({
				effects : highlightCompartment.reconfigure([customHighlightPlugin(renderer, tab, settings), highlightExtension[renderer] ?? []]),
			});
		}, [renderer, tab]);

		// When settings or tab change, reapply any settings
		useEffect(()=>{
    		const view = viewRef.current;
    		if(!view) return;

    		view.dispatch({
        		effects : settingsCompartment.reconfigure(
           		createSettingsExtensions(settings)
        		),
    		});
		}, [settings, tab]);

		useImperativeHandle(ref, ()=>({

			injectText : (text)=>{
				const view = viewRef.current;

				view.dispatch(
					view.state.replaceSelection(text)
				);
				view.focus();
			},
			getCursorPosition : ()=>viewRef.current.state.selection.main.head,

			setCursorToLine : (pageNumber, lineNumber)=>{
				const pagePos = pageMap.current[pageNumber - 1] ?? 0;
				const view = viewRef.current;
				if(!view) return;

				const pageStartLine = view.state.doc.lineAt(pagePos);
				const newLocationLine = pageStartLine.number + lineNumber + 1;
				const newLocation = view.state.doc.line(newLocationLine);

				view.dispatch({
					selection : { anchor: newLocation.from  },
				});
			},

			setCursorPosition : (pos)=>{
				const view = viewRef.current;
				if(!view) return;

				view.dispatch({
					selection : { pos: pos },
				});
			},

			scrollToPage : (pageNumber, smooth = true)=>{
				const view = viewRef.current;
				if(!view) return;

				const pos = pageMap.current[pageNumber - 1] ?? 0;

				view.dispatch({
					selection : { anchor: pos },
					effects   : [flashCursorLineEffect.of(pos), EditorView.scrollIntoView(pos, { y: 'start' })],
				});

				view.focus();

				setTimeout(()=>{
					view.dispatch({
						effects : flashCursorLineEffect.of(null)
					});
				}, 400);
			},

			formatCode : ()=>formatCSS(viewRef.current),

			undo : ()=>undo(viewRef.current),
			redo : ()=>redo(viewRef.current),

			find : ()=>openSearchPanel(viewRef.current),

			historySize : ()=>{
				const view = viewRef.current;
				if(!view) return { done: 0, undone: 0 };

				return {
					done   : undoDepth(view.state),
					undone : redoDepth(view.state),
				};
			},
			foldAll   : ()=>foldAll(),
			unfoldAll : ()=>unfoldAll(),

			focus : ()=>viewRef.current.focus(),
		}));

		return <div className={`codeEditor ${tab}`} ref={editorRef} style={style} />;
	},
);

export default CodeEditor;
