//This file is here to make sure the navitem can do its job without having to worry about different error structures

const normalizeError = (error = {}) => {
	try {
		const response = error?.response;
		const status = response?.status;
		const body = response?.body || {};

		const HBErrorCode = body.HBErrorCode;
		const errorCode = error?.code; 

		const loginUrl = `https://www.naturalcrit.com/login?redirect=${encodeURIComponent(window.location.href)}`;

		const loginOptions = [
			{ text: 'Sign In', function: () => window.open(loginUrl, '_blank', 'noopener,noreferrer') },
			{ text: 'Not Now', function: () => {} },
		];

		const errors = {
			409: { code: '409', title: 'Conflict', message: body.message || 'Please refresh to get the latest changes.' },
			412: { code: '412', title: 'Client out of date', message: body.message || 'Save your changes elsewhere and refresh.' },
			HB04: { code: 'HB04', title: 'Not signed in', message: 'You are no longer signed in as an author of this brew.', options: loginOptions },
			STORAGE_QUOTA_EXCEEDED: {
				code: 'STORAGE_QUOTA_EXCEEDED',
				title: 'Storage quota exceeded',
				message: "Can't save because your Google Drive seems to be full!",
			},
			GOOGLE_AUTH: {
				code: 'GOOGLE_AUTH',
				title: 'Google authentication expired',
				message: 'Your Google credentials have expired. Sign in again with Google.',
				options: loginOptions,
			},

			HB09: { code: 'HB09', title: 'Theme import error', message: `Unable to retrieve theme. Verify that brew ${body.brewId} still exists.` },
			HB10: { code: 'HB10', title: 'Invalid theme', message: `Brew ${body.brewId} is not tagged with meta:theme.` },
			HB13: { code: 'HB13', title: 'Database connection lost', message: 'The server has lost connection to the database.' },
			ECONNABORTED: {
				code: 'ECONNABORTED',
				title: 'Request timeout',
				message: 'The request was interrupted or timed out. Check your internet connection.',
			},
		};

		let normalized;

		// HTTP status errors
		if (status === 409 || status === 412) {
			normalized = errors[status];
		}
		else if (HBErrorCode) {
			normalized = errors[`HB${HBErrorCode}`];
		}
		else if (body.errors?.some((err) => err.reason === 'storageQuotaExceeded')) {
			normalized = errors.STORAGE_QUOTA_EXCEEDED;
		}
		else if (/^\/api.*Google.*$/m.test(response?.req?.url || '')) {
			normalized = errors.GOOGLE_AUTH;
		}
		else if (errorCode) {
			normalized = errors[errorCode];
		}

		// If it fails, just return null
		if (!normalized) {
			return null;
		}

		return {
			...normalized,
			options: normalized.options || [],

			raw: error,

			details: { status, errorCode, HBErrorCode, response, stack: error?.stack },
		};
	} catch (normalizationError) {
		console.error('Error normalization failed:', normalizationError);
		return null;
	}
};

export default normalizeError;
