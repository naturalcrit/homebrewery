import './printPage.less';

import React, { useEffect, useState, useRef } from 'react';
import _ from 'lodash';
import Headtags         from '@vitreum/headtags.js';
const Meta = Headtags.Meta;
import MarkdownLegacy from '@shared/markdownLegacy.js';
import { hbfm } from 'marked-hbfm';

import Themes from '@themes/themes.json';

const BREWKEY = 'homebrewery-new';
const STYLEKEY = 'homebrewery-new-style';
const METAKEY = 'homebrewery-new-meta';

const PrintPage = ({ query = {}, brew = { text: '', style: '', renderer: 'legacy', lang: '' } }) => {
	const [currentBrew, setCurrentBrew] = useState({
		text: brew.text || '',
		style: brew.style || undefined,
		renderer: brew.renderer || 'legacy',
		theme: brew.theme || '5ePHB',
		lang: brew.lang || 'en',
	});

	const pagesRef = useRef(null);

	console.log(query, brew);

	useEffect(() => {
		//for printing from /new
		if (query.local == 'print') {
			const brewStorage = localStorage.getItem(BREWKEY);
			const styleStorage = localStorage.getItem(STYLEKEY);
			const metaStorage = JSON.parse(localStorage.getItem(METAKEY));

			setCurrentBrew({
				text: brewStorage,
				style: styleStorage,
				renderer: metaStorage?.renderer || 'legacy',
				theme: metaStorage?.theme || '5ePHB',
				lang: metaStorage?.lang || 'en',
			});
		}

		if (query.dialog) window.print();
	}, []);

	const renderStyle = () => {
		if (!currentBrew.style) return;
		//return <div style={{ display: 'none' }} dangerouslySetInnerHTML={{ __html: `<style>@layer styleTab {\n${brew.style}\n} </style>` }} />;
		return <div style={{ display: 'none' }} dangerouslySetInnerHTML={{ __html: `<style>\n${currentBrew.style}\n</style>` }} />;
	};

	const renderPages = () => {
		if (currentBrew.renderer == 'legacy') {
			return _.map(currentBrew.text.split('\\page'), (pageText, index) => {
				return (
					<div
						className='phb page'
						id={`p${index + 1}`}
						dangerouslySetInnerHTML={{ __html: MarkdownLegacy.render(pageText) }}
						key={index}
					/>
				);
			});
		} else {
			return _.map(currentBrew.text.split(/^\\page$/gm), (pageText, index) => {
				pageText += `\n\n&nbsp;\n\\column\n&nbsp;`; //Artificial column break at page end to emulate column-fill:auto (until `wide` is used, when column-fill:balance will reappear)
				return (
					<div className='page' id={`p${index + 1}`} key={index}>
						<div className='columnWrapper' dangerouslySetInnerHTML={{ __html: hbfm.render(pageText) }} />
					</div>
				);
			});
		}
	};

	const render = () => {
		const rendererPath = currentBrew.renderer == 'V3' ? 'V3' : 'Legacy';
		const themePath = currentBrew.theme ?? '5ePHB';
		const baseThemePath = Themes[rendererPath][themePath].baseTheme;

		return (
			<div className='sitePage printPage'>
				<Meta name='robots' content='noindex, nofollow' />
				<link href={`/themes/${rendererPath}/Blank/style.css`} rel='stylesheet' />
				{baseThemePath && <link href={`/themes/${rendererPath}/${baseThemePath}/style.css`} rel='stylesheet' />}
				<link href={`/themes/${rendererPath}/${themePath}/style.css`} rel='stylesheet' />
				{/* Apply CSS from Style tab */}
				{renderStyle()}
				<div className='pages' ref={pagesRef} lang={currentBrew.lang}>
					{renderPages()}
				</div>
			</div>
		);
	};

	return render();
};

export default PrintPage;
