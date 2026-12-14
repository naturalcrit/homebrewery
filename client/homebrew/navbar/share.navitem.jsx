import React from 'react';
import dedent from 'dedent';
import Nav from './nav.jsx';

const getShareId = (brew)=>{
	if(!brew) return null;
	return brew.googleId && !brew.stubbed
		? brew.googleId + brew.shareId
		: brew.shareId;
};
const getEditId = (brew)=>{
	if(!brew) return null;
	return brew.googleId && !brew.stubbed ? brew.googleId + brew.editId : brew.editId;
};

const getRedditLink = (brew)=>{
	const text = dedent`
			Hey guys! I've been working on this homebrew. I'd love your feedback. Check it out.

			**[Homebrewery Link](${global.config.baseUrl}/share/${getShareId(brew)})**`;

	return `https://www.reddit.com/r/UnearthedArcana/submit?title=${encodeURIComponent(brew.title.toWellFormed())}&text=${encodeURIComponent(text)}`;
};

export default ({ brew, disabled, currentPage, pageName })=>{
	return (
		<Nav.section>
			<Nav.item color='purple' icon='fas fa-code' href={`/source/${getShareId(brew)}`} disabled={disabled}>
				View Source page
			</Nav.item>
			<Nav.item color='steel' icon={'fas fa-pencil'} href={`/edit/${getEditId(brew)}`} disabled={disabled || !brew?.editId || pageName === 'editPage'}>
				View edit page
			</Nav.item>
			<Nav.item color='blue' icon={'fas fa-share-alt'} href={`/share/${getShareId(brew)}`} disabled={disabled || pageName === 'sharePage'}>
				view share page
			</Nav.item>
			<Nav.item color='teal' icon={'far fa-copy'} onClick={()=>{navigator.clipboard.writeText(`${global.config.baseUrl}/share/${getShareId(brew)}`);}} disabled={disabled}>
				copy share url
			</Nav.item>
			{currentPage > 1 &&
			<Nav.item
				color='blue'
				onClick={()=>{navigator.clipboard.writeText(`${global.config.baseUrl}/share/${getShareId(brew)}#p${currentPage}`);}}>
				copy url (page {currentPage})
			</Nav.item>}
			<Nav.item color='blue' icon={'fab fa-reddit-alien'} href={!disabled && getRedditLink(brew)} newTab rel='noopener noreferrer' disabled={disabled || pageName === 'sharePage'}>
				post to reddit
			</Nav.item>
		</Nav.section>
	);
};
