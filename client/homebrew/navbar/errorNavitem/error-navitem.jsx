import './error-navitem.less';
import React from 'react';
import Nav from '../nav.jsx';
import normalizeError from './errorNormalizer';

const ErrorNavItem = ({ error = {}, options, clearError }) => {
	if(!error) return null;

	const normalized = normalizeError(error);
	const actions = options ?? normalized.options;

	const rawMessage = normalized.raw?.stack || normalized.raw?.message || String(normalized.raw);

	console.log(rawMessage);
	return (
		<Nav.item className='error' icon='fas fa-exclamation-triangle'>
			<div className='errorContainer'>
				<button className='errorClose' onClick={clearError} aria-label='Close error'>
					<i className='fas fa-times' />
				</button>
				<h3>
					Error {normalized.code} - {normalized.title}
				</h3>

				<p>{normalized.message || rawMessage}</p>

				{normalized.code === 'UNKNOWN' && <pre>{rawMessage}</pre>}

				{actions.map((option, index) => (
					<button key={index} onClick={option.function}>
						{option.text}
					</button>
				))}
			</div>
		</Nav.item>
	);
};

export default ErrorNavItem;
