/*eslint max-lines: ["warn", {"max": 300, "skipBlankLines": true, "skipComments": true}]*/
import './listPage.less';
import React, { useEffect, useState, useMemo } from 'react';
import moment from 'moment';
import _ from 'lodash';

import BrewItem from './brewItem/brewItem.jsx';
import Navbar from '../../../navbar/navbar.jsx';

const USERPAGE_SORT_DIR = 'HB_listPage_sortDir';
const USERPAGE_SORT_TYPE = 'HB_listPage_sortType';
const USERPAGE_GROUP_VISIBILITY_PREFIX = 'HB_listPage_visibility_group';
const USERPAGE_LAYOUT_MODE = 'HB_listPage_layout_mode';
const USERPAGE_THEME_MODE = 'HB_listPage_theme_mode';

const DEFAULT_SORT_TYPE = 'alpha';
const DEFAULT_SORT_DIR = 'asc';
const DEFAULT_LAYOUT_MODE = 'grid';
const DEFAULT_THEME_MODE = 'light';

const brewSorters = {
	'alpha'   : (brew)=>_.deburr(brew.title).trim().toLowerCase(),
	'created' : (brew)=>moment(brew.createdAt).format(),
	'updated' : (brew)=>moment(brew.updatedAt).format(),
	'views'   : (brew)=>brew.views
};

const ListPage = ({ brewCollection = [{ title: '', class: '', brews: [] }], pageName, pageTitle, navItems = <></>, query })=>{
	const [filterString, setFilterString] = useState(query?.filter || '');
	const [filterTags, setFilterTags] = useState(query?.tag || []);
	const [sortType, setSortType] = useState(query?.sort || null);
	const [sortDir, setSortDir] = useState(query?.dir || null);
	const [groupVisibility, setGroupVisibility] = useState({});
	const [layoutMode, setLayoutMode] = useState(DEFAULT_LAYOUT_MODE);
	const [themeMode, setThemeMode] = useState(DEFAULT_THEME_MODE);

	const [error, setError] = useState(null);

	useEffect(()=>{
		if(typeof window === 'undefined') return;

		const newSortType = sortType ?? (localStorage.getItem(USERPAGE_SORT_TYPE) || DEFAULT_SORT_TYPE);
		const newSortDir = sortDir ?? (localStorage.getItem(USERPAGE_SORT_DIR) || DEFAULT_SORT_DIR);
		const newLayoutMode = localStorage.getItem(USERPAGE_LAYOUT_MODE) || DEFAULT_LAYOUT_MODE;
		const newThemeMode = localStorage.getItem(USERPAGE_THEME_MODE) || DEFAULT_THEME_MODE;

		const initialGroupVisibility = brewCollection.reduce((visibility, brewGroup)=>{
			visibility[brewGroup.class] = (localStorage.getItem(`${USERPAGE_GROUP_VISIBILITY_PREFIX}_${brewGroup.class}`) ?? 'true') == 'true';
			return visibility;
		}, {});

		setGroupVisibility(initialGroupVisibility);
		setSortType(newSortType);
		setSortDir(newSortDir);
		setLayoutMode(newLayoutMode);
		setThemeMode(newThemeMode);

		updateUrl(filterString, newSortType, newSortDir, filterTags);
	}, []);

	const updateUrl = (filterTerm, sortType, sortDir, filterTags)=>{
		const url = new URL(window.location.href);

		url.searchParams.set('sort', sortType);
		url.searchParams.set('dir', sortDir);

		// Add tags to URL in alphabetical order
		url.searchParams.delete('tag');
		filterTags.forEach((tag)=>url.searchParams.append('tag', tag));

		if(!filterTerm) url.searchParams.delete('filter');
		else url.searchParams.set('filter', filterTerm);

		window.history.replaceState(null, null, url);
	};

	const renderBrews = (brews)=>{
		if(!brews.length) return <div className='noBrews'>No Brews.</div>;

		return brews.map((brew, idx)=>(
			<BrewItem
				brew={brew}
				key={idx}
				reportError={(e)=>setError(e)}
				theme={themeMode}
				updateListFilter={handleFilterTagChange}
			/>
		));
	};

	const handleSortOptionChange = (event)=>{
		updateUrl(filterString, event.target.value, sortDir, filterTags);
		setSortType(event.target.value);
		localStorage.setItem(USERPAGE_SORT_TYPE, event.target.value);
	};

	const handleSortDirChange = ()=>{
		const newDir = sortDir == 'asc' ? 'desc' : 'asc';

		updateUrl(filterString, sortType, newDir, filterTags);
		setSortDir(newDir);
		localStorage.setItem(USERPAGE_SORT_DIR, newDir);
	};

	const renderSortOption = (sortTitle, sortValue)=>(
		<label className={`option ${sortType == sortValue ? 'active' : ''}`}>
			<button value={sortValue} onClick={sortType == sortValue ? handleSortDirChange : handleSortOptionChange}>
				{sortTitle}
			</button>
			{sortType == sortValue && <i className={`sortDir fas ${sortDir == 'asc' ? 'fa-sort-up' : 'fa-sort-down'}`}></i>}
		</label>
	);

	const handleFilterTextChange = (e)=>{
		setFilterString(e.target.value);
		updateUrl(e.target.value, sortType, sortDir, filterTags);
	};

	const handleFilterTagChange = (newTag)=>{
		const alreadyExists = filterTags.some((t)=>t.toLowerCase() == newTag.toLowerCase());

		const newFilterTags = alreadyExists
			? filterTags.filter((t)=>t.toLowerCase() != newTag.toLowerCase())	//Remove tag if it already exists
			: [...filterTags, newTag];											//Add tag if it doesn't exist

		newFilterTags.sort((a, b)=>a.indexOf(':') - b.indexOf(':') || a.toLowerCase().localeCompare(b.toLowerCase()));

		setFilterTags(newFilterTags);
		updateUrl(filterString, sortType, sortDir, newFilterTags);
	};

	const renderFilterOption = ()=>(
		<div className='filter-option'>
			<label>
				<i className='fas fa-search'></i>
				<input type='search' placeholder='filter title/description/tags' onChange={handleFilterTextChange} value={filterString} />
			</label>
		</div>
	);

	const renderTagsOptions = ()=>{
		if(!filterTags.length) return;
		return (
			<div className='tags-container'>
				Tags:
				{filterTags.map((tag, idx)=>{
					const matches = tag.match(/^(?:([^:]+):)?([^:]+)$/);
					return (
						<span
							key={idx}
							className={matches[1]}
							onClick={()=>handleFilterTagChange(tag)}>
							{matches[2]}
						</span>
					);
				})}
			</div>
		);
	};

	const renderSortOptions = ()=>(
		<div className='radio-toggle sort-container'>
			<h6>Sort by :</h6>
			{renderSortOption('Title', 'alpha')}
			{renderSortOption('Created Date', 'created')}
			{renderSortOption('Updated Date', 'updated')}
			{renderSortOption('Views', 'views')}
		</div>
	);

	const getSortedBrews = (brews)=>{
		const testString = _.deburr(filterString).toLowerCase();

		return _.orderBy(_.filter(brews, (brew)=>{
			const brewStrings = _.deburr([brew.title, brew.description, brew.tags].join('\n').toLowerCase());

			// Collect all brews that match the filter string and all of the filter tags
			return brewStrings.includes(testString) && filterTags.every((tag)=>
				Array.isArray(brew.tags) && //TODO: brew.tags should be converted to array at load so we don't have to catch it here
				brew.tags.some((brewTag)=>brewTag.toLowerCase() == tag.toLowerCase())
			);
		}), brewSorters[sortType], sortDir);
	};

	const sortedBrewCollection = useMemo(()=>{
		return brewCollection.map((brewGroup)=>({ ...brewGroup, brews: getSortedBrews(brewGroup.brews) }));
	}, [brewCollection, filterString, filterTags, sortType, sortDir]);

	const toggleBrewCollectionState = (brewGroupClass)=>{
		const visible = !groupVisibility[brewGroupClass];
		localStorage.setItem(`${USERPAGE_GROUP_VISIBILITY_PREFIX}_${brewGroupClass}`, visible);
		setGroupVisibility({...groupVisibility, [brewGroupClass]: visible});
	};

	const renderBrewCollection = ()=>{
		if(sortedBrewCollection.length === 0)
			return <h1>No Brews</h1>;

		return sortedBrewCollection.map((brewGroup, idx)=>{
			const visible = groupVisibility[brewGroup.class];

			return (<>
				<h1
					className={visible ? 'active' : 'inactive'}
					onClick={()=>toggleBrewCollectionState(brewGroup.class)}>
					{brewGroup.title || 'No Title'}
				</h1>
				<div key={idx} className={`brewGroup ${brewGroup.class ?? ''} ${layoutMode}`}>
					{visible ? renderBrews(brewGroup.brews) : <></>}
				</div>
			</>);
		});
	};

	const handleLayoutChange = (mode)=>{
		setLayoutMode(mode);
		localStorage.setItem(USERPAGE_LAYOUT_MODE, mode);
	};

	const renderLayoutModeOptions = ()=>(
		<div className='radio-toggle layout-container'>
			<h6>View:</h6>
			<label className='option' title='grid'>
				<input name='layout-mode' type='radio' onChange={()=>handleLayoutChange('grid')} checked={layoutMode === 'grid'} />
				<i className='fac compressed-grid'></i>
			</label>
			<label className='option' title='list'>
				<input name='layout-mode' type='radio' onChange={()=>handleLayoutChange('list')} checked={layoutMode === 'list'} />
				<i className='fas fa-bars'></i>
			</label>
			<label className='option' title='card'>
				<input name='layout-mode' type='radio' onChange={()=>handleLayoutChange('card')} checked={layoutMode === 'card'} />
				<i className='fac format-card'></i>
			</label>
		</div>
	);

	const handleThemeChange = (mode)=>{
		setThemeMode(mode);
		localStorage.setItem(USERPAGE_THEME_MODE, mode);
	};

	const renderThemePicker = ()=>(
		<div className='radio-toggle theme-container'>
			<h6>Theme:</h6>
			<label className='option'>
				<input type='radio' name='theme' onChange={()=>handleThemeChange('light')} checked={themeMode === 'light'}/>
				<i className='fas fa-sun'/>
			</label>
			<label className='option'>
				<input type='radio' name='theme' onChange={()=>handleThemeChange('dark')}  checked={themeMode === 'dark'}/>
				<i className='fas fa-moon'/>
			</label>
		</div>
	);

	const renderNav = ()=>(
		<div className='listPageNav'>
			{renderLayoutModeOptions()}
			{renderThemePicker()}
			{renderSortOptions()}
			{renderFilterOption()}
			{renderTagsOptions()}
		</div>
	);

	return (
		<div className='sitePage listPage'>
			<Navbar pageName={pageName} title={pageTitle} error={error} clearError={()=>setError(null)}>{navItems}</Navbar>
			{renderNav()}

			<div className={`content V3 ${`${themeMode}Mode`}`}>
				<div className='brewCollection'>{renderBrewCollection()}</div>
			</div>
		</div>
	);
};

export default ListPage;
