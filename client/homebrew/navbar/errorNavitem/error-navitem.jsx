import './error-navitem.less';
import React from 'react';
import normalizeError from './errorNormalizer';
import Dialog from '@components/dialog.jsx';

const ErrorNavItem = ({ error, options, clearError }) => {
	if (!error) return null;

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

	const actions = options ?? normalized?.options ?? [];

	return (
		<div className='errorContainer'>
			<Dialog className='error' closeText={<i className='fas fa-times dismiss' />} onClose={clearError}>
				<i className='triangle fas fa-triangle-exclamation' />
				{normalized ? (
					<>
						<h3>
							Error {normalized.code} - {normalized.title}
						</h3>
						<hr />
						<p>{typeof normalized.message === 'string' ? normalized.message : rawMessage}</p>

						{normalized.code === 'UNKNOWN' && <pre>{rawMessage}</pre>}

						{actions.map((option, index) => (
							<button key={index} onClick={option.function}>
								{option.text}
							</button>
						))}
					</>
				) : (
					<>
						<h3>Error: {error.status || error.HBErrorCode || 'Unknown error'}</h3>
						<hr />
						<pre>{rawMessage}</pre>
					</>
				)}
			</Dialog>
		</div>
	);
};

export default ErrorNavItem;
