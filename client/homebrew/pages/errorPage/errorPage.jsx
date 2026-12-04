import './errorPage.less';
import React      from 'react';
import UIPage     from '../basePages/uiPage/uiPage.jsx';
import { hbfm }   from 'marked-hbfm';
import ErrorIndex from './errors/errorIndex.js';

const ErrorPage = ({ brew })=>{
	// Retrieving the error text based on the brew's error code from ErrorIndex
	const errorText = ErrorIndex(brew.HBErrorCode.toString(), { brew }) || '';

	return (
		<UIPage brew={{ title: 'Crit Fail!' }}  pageName='errorPage' title={`Error ${brew?.status || '000'}`}>
			<div className='dataGroup'>
				<div className='errorTitle'>
					<h1>{`Error ${brew?.status || '000'}`}</h1>
					<h4>{brew?.text || 'No error text'}</h4>
				</div>
				<hr />
				<div dangerouslySetInnerHTML={{ __html: hbfm.render(errorText) }} />
			</div>
		</UIPage>
	);
};

export default ErrorPage;
