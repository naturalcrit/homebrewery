import React from 'react';
import './uiPage.less';
import Navbar from '../../../navbar/navbar.jsx';

const UIPage = ({ pageName, pageTitle, brew, children })=><div className='sitePage uiPage'>
	<Navbar pageName={pageName} title={pageTitle} />
	<div className='content'>
		{children}
	</div>
</div>;

export default UIPage;
