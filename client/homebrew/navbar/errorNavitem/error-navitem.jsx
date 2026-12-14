import './error-navitem.less';
import React from 'react';
import normalizeError from './errorNormalizer';

const ErrorNavItem = ({ error, options, clearError }) => {
	if (!error) return null;

	console.log(error);
	const normalized = normalizeError(error);

	const rawMessage = (() => {
		const raw = normalized?.raw ?? error;

		if (typeof raw === 'string') return raw;

		if (raw?.stack) return raw.stack;
		if (raw?.message) return raw.message;

		try {
			return JSON.stringify(raw, null, 2);
		} catch {
			return String(raw);
		}
	})();

	if (!normalized) {
		return (
			<div className='errorContainer'>
				<button className='errorClose' onClick={clearError} aria-label='Close error'>
					<i className='fas fa-times' />
				</button>

				<h3>Error: {error.status || error.HBErrorCode || 'Unknown error'}</h3>

				<pre>{rawMessage}</pre>
			</div>
		);
	}

	const actions = options ?? normalized.options ?? [];

	return (
		<div className='errorContainer'>
			<button className='errorClose' onClick={clearError} aria-label='Close error'>
				<i className='fas fa-times' />
			</button>

			<h3>
				Error {normalized.code} - {normalized.title}
			</h3>

			<p>{typeof normalized.message === 'string' ? normalized.message : rawMessage}</p>

			{normalized.code === 'UNKNOWN' && <pre>{rawMessage}</pre>}

			{actions.map((option, index) => (
				<button key={index} onClick={option.function}>
					{option.text}
				</button>
			))}
		</div>
	);
};

export default ErrorNavItem;
