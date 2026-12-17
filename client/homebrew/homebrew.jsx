import 'core-js/es/string/to-well-formed.js'; // Polyfill for older browsers
import './homebrew.less';
import { BrowserRouter as Router, Routes, Route, useParams, useSearchParams } from 'react-router';

import { updateLocalStorage } from './utils/updateLocalStorage/updateLocalStorageKeys.js';

import HomePage    from './pages/homePage/homePage.jsx';
import EditPage    from './pages/editPage/editPage.jsx';
import UserPage    from './pages/userPage/userPage.jsx';
import SharePage   from './pages/sharePage/sharePage.jsx';
import NewPage     from './pages/newPage/newPage.jsx';
import ErrorPage   from './pages/errorPage/errorPage.jsx';
import VaultPage   from './pages/vaultPage/vaultPage.jsx';
import AccountPage from './pages/accountPage/accountPage.jsx';
import PrintPage from './pages/printPage/printPage.jsx';

const WithRoute = ({ el: Element, ...rest })=>{
	const params = useParams();
	const [searchParams] = useSearchParams();
	const queryParams = Object.fromEntries(searchParams?.entries() || []);
	queryParams.tag = searchParams.getAll('tag');
	return <Element {...rest} {...params} query={queryParams} />;
};

const Homebrew = (props)=>{
	const {
		url = '',
		version = '0.0.0',
		account = null,
		config,
		brew = {
			title     : '',
			text      : '',
			shareId   : null,
			editId    : null,
			createdAt : null,
			updatedAt : null,
			lang      : ''
		},
		userThemes,
		brews,
		enablev4
	} = props;

	global.account       = account;
	global.version       = version;
	global.config        = config;
	global.enablev4      = enablev4;

	const backgroundObject = ()=>{
		if(config?.deployment || config?.developmentStyle) {
			const bgText = config?.deployment || 'Local';
			return {
				backgroundImage : `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' version='1.1' height='100px' width='200px'><text x='0' y='15' fill='%23fff7' font-size='20'>${bgText}</text></svg>")`
			};
		}
		return null;
	};

	updateLocalStorage();

	if(brew.pureError) {
		return (
			<Router>
				<div className={`homebrew${(config?.deployment || config?.developmentStyle) ? ' deployment' : ''}`} style={backgroundObject()}>
					<Routes>
						<Route path={brew.originalUrl} element={<WithRoute el={ErrorPage} brew={brew} />} />
					</Routes>
				</div>
			</Router>
		);
	}

	return (
		<Router>
			<div className={`homebrew${(config?.deployment || config?.developmentStyle) ? ' deployment' : ''}`} style={backgroundObject()}>
				<Routes>
					<Route path='/'         element={<WithRoute el={HomePage} brew={brew} />} />
					<Route path='/*'        element={<WithRoute el={HomePage} brew={brew} />} />
					<Route path='/legacy'   element={<WithRoute el={HomePage} brew={brew} />} />

					<Route path='/new/:id'  element={<WithRoute el={NewPage}  brew={brew} userThemes={userThemes}/>} />
					<Route path='/new'      element={<WithRoute el={NewPage}  userThemes={userThemes}/> } />

					<Route path='/edit/:id' element={<WithRoute el={EditPage} brew={brew} userThemes={userThemes}/>} />

					<Route path='/share/:id' element={<WithRoute el={SharePage} brew={brew} />} />
					<Route path='/print/:id' element={<WithRoute el={PrintPage} brew={brew} />} />
					<Route path='/print' element={<WithRoute el={PrintPage} />} />
					<Route path='/changelog' element={<WithRoute el={SharePage} brew={brew} pageName={'changelog'} title={'Changelog: version ' + version} disableMeta={true} />} />
					<Route path='/faq'       element={<WithRoute el={SharePage} brew={brew} pageName={'faq'} title={'Frequent Asked Questions'} disableMeta={true} />} />
					<Route path='/migrate'   element={<WithRoute el={SharePage} brew={brew} pageName={'migrate'} title={'Converting Documents'} disableMeta={true} />} />

					<Route path='/account'        element={<WithRoute el={AccountPage} brew={brew} accountDetails={brew.accountDetails} />} />
					<Route path='/error'          element={<WithRoute el={ErrorPage}   brew={brew} />} />

					<Route path='/user/:username' element={<WithRoute el={UserPage}    brews={brews} />} />
					<Route path='/vault'          element={<WithRoute el={VaultPage}/>}/>
				</Routes>
			</div>
		</Router>
	);
};

export default Homebrew;
