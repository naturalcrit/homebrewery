import './tagInput.less';
import React, { useState, useEffect } from 'react';
import Combobox from '@components/combobox.jsx';

import { tagSuggestionList, canonizationList } from './curatedTagSuggestionList.js';

const TagInput = ({ id, tooltip, label, valuePatterns, values = [], unique = true, placeholder = '', smallText = '', onChange })=>{
	const [tagList, setTagList] = useState(
		values.map((value)=>({
			value,
			editing : false,
			draft   : '',
		})),
	);

	useEffect(()=>{
		const incoming = values || [];
		const current = tagList.map((t)=>t.value);

		const changed = incoming.length !== current.length || incoming.some((v, i)=>v !== current[i]);

		if(changed) {
			setTagList(
				incoming.map((value)=>({
					value,
					editing : false,
				})),
			);
		}
	}, [values]);

	useEffect(()=>{
		onChange?.({
			target : { value: tagList.map((t)=>t.value) },
		});
	}, [tagList]);

	const normalizeValue = (input)=>{
		const lowerInput = input.toLowerCase();
		let normalizedTag = input;

		for (const group of canonizationList) {
			for (const tag of group) {
				if(!tag) continue;

				const index = lowerInput.indexOf(tag.toLowerCase());
				if(index !== -1) {
					normalizedTag = input.slice(0, index) + group[0] + input.slice(index + tag.length);
					break;
				}
			}
		}

		if (normalizedTag.includes(':')) {
			const colonIndex = normalizedTag.indexOf(':');
			const rawType = normalizedTag.slice(0, colonIndex);
			const rawValue = normalizedTag.slice(colonIndex + 1);

			const tagType = rawType.trim().toLowerCase();
			const tagValue = rawValue.trim();

			if (tagValue.length > 0) {
				const chars = Array.from(tagValue);
				chars[0] = chars[0].toUpperCase();
				normalizedTag = `${tagType}:${chars.join('')}`;
			}
			// Trims spaces around colon and capitalizes the first Unicode character
			// after the colon, without losing subsequent colons.
		}
		return normalizedTag;
	};

	const submitTag = (newValue, index = null)=>{
		const trimmed = newValue?.trim();
		if(!trimmed) return;
		if(!valuePatterns.test(trimmed)) return;

		const normalizedTag = normalizeValue(trimmed);

		setTagList((prev)=>{
			const existsIndex = prev.findIndex((t)=>t.value.toLowerCase() === normalizedTag.toLowerCase());
			if(unique && existsIndex !== -1) return prev;
			if(index !== null) {
				return prev.map((t, i)=>(i === index ? { ...t, value: normalizedTag, editing: false } : t));
			}

			return [...prev, { value: normalizedTag, editing: false }];
		});
	};

	const removeTag = (index)=>{
		setTagList((prev)=>prev.filter((_, i)=>i !== index));
	};

	const editTag = (index)=>{
		setTagList((prev)=>prev.map((t, i)=>(i === index ? { ...t, editing: true, draft: t.value } : t)));
	};

	const stopEditing = (index)=>{
		setTagList((prev)=>prev.map((t, i)=>(i === index ? { ...t, editing: false, draft: '' } : t)));
	};

	const suggestionOptions = tagSuggestionList.map((tag)=>{
		const tagType = tag.split(':');

		let classes = 'item';
		switch (tagType[0]) {
		case 'type':
			classes = 'item type';
			break;
		case 'group':
			classes = 'item group';
			break;
		case 'meta':
			classes = 'item meta';
			break;
		case 'system':
			classes = 'item system';
			break;
		default:
			classes = 'item';
			break;
		}

		return (
			<div className={classes} key={`tag-${tag}`} value={tag} data={tag}>
				{tag}
			</div>
		);
	});

	return (
		<div className='tagInputWrap'>
			<Combobox
				id={id}
				trigger='click'
				className='tagInput-dropdown'
				defaultValue=''
				placeholder={placeholder}
				options={label === 'tags' ? suggestionOptions : []}
				tooltip={tooltip}
				autoSuggest={
					label === 'tags'
						? {
							suggestMethod           : 'startsWith',
							clearAutoSuggestOnClick : true,
							filterOn                : ['value', 'title'],
						}
						: { suggestMethod: 'includes', clearAutoSuggestOnClick: true, filterOn: [] }
				}
				valuePatterns={valuePatterns.source}
				onSelect={(value)=>submitTag(value)}
				onEntry={(e)=>{
					if(e.key === 'Enter') {
						e.preventDefault();
						submitTag(e.target.value);
					}
				}}
			/>
			<ul className='list'>
				{tagList.map((t, i)=>t.editing ? (
					<input
						id={`${id}-${i}`}
						key={i}
						type='text'
						value={t.draft} // always use draft
						pattern={valuePatterns.source}
						onChange={(e)=>setTagList((prev)=>prev.map((tag, idx)=>(idx === i ? { ...tag, draft: e.target.value } : tag)),
						)
						}
						onKeyDown={(e)=>{
							if(e.key === 'Enter') {
								e.preventDefault();
								submitTag(t.draft, i); // submit draft
								setTagList((prev)=>prev.map((tag, idx)=>(idx === i ? { ...tag, draft: '' } : tag)),
								);
							}
							if(e.key === 'Escape') {
								stopEditing(i);
								e.target.blur();
							}
						}}
						autoFocus
					/>
				) : (
					<li key={i} className='tag' onClick={()=>editTag(i)}>
						{t.value}
						<button
							className='delete'
							type='button'
							aria-label={`remove ${t.value} tag`}
							onClick={(e)=>{
								e.stopPropagation();
								removeTag(i);
							}}>
							<i className='fa fa-times fa-fw' />
						</button>
					</li>
				),
				)}
			</ul>
		</div>
	);
};

export default TagInput;
