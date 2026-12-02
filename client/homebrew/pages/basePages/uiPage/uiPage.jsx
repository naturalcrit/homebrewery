import React from 'react';
import './uiPage.less';
import Navbar from '../../../navbar/navbar.jsx';

const UIPage = ({ brew, children })=><div className='sitePage uiPage'>
	<Navbar pageName={this.props.pageName} title={this.props.title} />
	<div className='content'>
		{children}
	</div>
</div>;

export default UIPage;
