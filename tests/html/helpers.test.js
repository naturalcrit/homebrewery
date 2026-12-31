import {
	fetchThemeBundle,
	brewSnippetsToJSON,
	debugTextMismatch,
	yamlSnippetsToText,
} from '../../shared/helpers.js';

import dedent from 'dedent';

// Marked.js adds line returns after closing tags on some default tokens.
// This removes those line returns for comparison sake.
String.prototype.trimReturns = function(){
	return this.replace(/\r?\n|\r/g, '');
};

const brewSnippetsThemeTest =  [
	{
		name     : 'Test Theme',
		snippets : `\\snippet First Theme Snippet
I am the first theme snippet!

\\snippet Second Theme Snippet
I am the second theme Snippet!
`
	}
];

const brewSnippetsThemeTestSnippetStyleText =  [
	{
		name     : 'Test Theme',
		snippets : `\\snippet First Theme Snippet
I am the first theme snippet!

\\snippet Second Theme Snippet
I am the second theme Snippet!

\\style I am a Style Snippet
font-weight: bold;`
	}
];

const brewSnippetsBrewTest = `\\snippet First Brew Snippet
I am the first brew snippet!

\\snippet Second Brew Snippet
I am the second brew Snippet!`;

// Dedent breaks \\t processing.
const brewSnippetsBrewTestSnippetStyleText = `\\text First Brew Snippet
I am the first brew snippet!

\\text Second Brew Snippet
I am the second brew Snippet!

\\text I am a new-style text snippet
I am the third brew snippet!

\\style I am a Style Snippet
font-weight: bold;
`;

describe(`brewSnippetsToJSON`, ()=>{
	it('converts raw brew snippets without theme snippets to JSON', function() {
		const testMenuObject = {
			snippets : {
				groupName : 'Brew Snippets',
				icon      : 'fas fa-th-list',
				view      : 'text',
				snippets  : [{
					name        : 'Test Snippets JSON without theme snippets',
					subsnippets : [
						{
							gen  : 'I am the first brew snippet!\n',
							name : 'First Brew Snippet'
						}, {
							gen  : 'I am the second brew Snippet!',
							name : 'Second Brew Snippet'
						}
					] }]
			},
    		styles : {
    			groupName : 'Brew Styles',
    			icon      : 'fas fa-th-list',
    			snippets  : [],
    			view      : 'style',
    		},
		};
		const rendered = brewSnippetsToJSON(`Test Snippets JSON without theme snippets`, brewSnippetsBrewTest, null, true);
		expect(rendered).toStrictEqual(testMenuObject);
	});

	it('converts raw brew snippets with theme snippets to JSON - Old Format', function() {
		const testMenuObject = {
			snippets : {
				groupName : 'Brew Snippets',
				icon 	    : 'fas fa-th-list',
				view      : 'text',
				snippets  : [{
					gen         : '',
	  				icon        : '',
					name        : 'Test Theme',
					subsnippets : [
	  					{
							gen  : 'I am the first theme snippet!\n',
							icon : '',
							name : 'First Theme Snippet',
	 					},
	 					{
							gen  : 'I am the second theme Snippet!',
							icon : '',
							name : 'Second Theme Snippet',
	 					},
	  			] },
				{
					name        : 'Test Snippets JSON with theme snippets',
					subsnippets : [
						{
							gen  : 'I am the first brew snippet!\n',
							name : 'First Brew Snippet'
						},
						{
							gen  : 'I am the second brew Snippet!',
							name : 'Second Brew Snippet'
						}
					]
				}]
			},
			styles : {
    	    	groupName : 'Brew Styles',
        		icon      : 'fas fa-th-list',
         		snippets  : [],
         		view      : 'style',
        	},

		};
		const rendered = brewSnippetsToJSON(`Test Snippets JSON with theme snippets`, brewSnippetsBrewTest, brewSnippetsThemeTest, true);
		expect(rendered).toStrictEqual(testMenuObject);
	});

	it('converts raw brew snippets with theme snippets to JSON - New Format', function() {
		const testMenuObject = {
			snippets : {
				groupName : 'Brew Snippets',
				icon 	    : 'fas fa-th-list',
				view      : 'text',
				snippets  : [{
					gen         : '',
	  				icon        : '',
					name        : 'Test Theme',
					subsnippets : [
	  					{
							gen  : 'I am the first theme snippet!\n',
							icon : '',
							name : 'First Theme Snippet',
	 					},
	 					{
							gen  : 'I am the second theme Snippet!\n',
							icon : '',
							name : 'Second Theme Snippet',
	 					},
	  			] },
				{
					name        : 'Test Snippets JSON with theme snippets',
					subsnippets : [
						{
							gen  : 'I am the first brew snippet!\n',
							name : 'First Brew Snippet'
						},
						{
							gen  : 'I am the second brew Snippet!\n',
							name : 'Second Brew Snippet'
						},
						{
							gen  : 'I am the third brew snippet!\n',
							name : 'I am a new-style text snippet'
						}
					]
				}]
			},
			styles : {
    	    	groupName : 'Brew Styles',
        		icon      : 'fas fa-th-list',
         		snippets  : [
	           		{
	             		gen         : '',
	             		icon        : '',
	             		name        : 'Test Theme',
	             		subsnippets : [
	                		{
	                 			gen  : 'font-weight: bold;',
				                 icon : '',
	                 			name : 'I am a Style Snippet',
	               			},
	             		],
	           		},
					{
             			name: 'Test Snippets JSON with theme snippets',
	             		subsnippets : [
	                		{
	                 			gen  : 'font-weight: bold;',
	                 			name : 'I am a Style Snippet',
	               			},
	             		],
	           		},
				],
         		view : 'style',
        	},

		};
		const rendered = brewSnippetsToJSON(`Test Snippets JSON with theme snippets`, brewSnippetsBrewTestSnippetStyleText, brewSnippetsThemeTestSnippetStyleText, true);
		expect(rendered).toStrictEqual(testMenuObject);
	});
});

describe(`YAMLSnippetsToText`, ()=>{
	it('converts brew snippet YAML to a string - Old Format', function() {
		const brewSnippetsYAML = [{
			subsnippets : [
				{
					gen  : 'I am the first brew snippet!\n',
					name : 'First Brew Snippet'
				}, {
					gen  : 'I am the second brew Snippet!',
					name : 'Second Brew Snippet'
				},
			]
		}];
		const rendered = yamlSnippetsToText(brewSnippetsYAML);
		expect(rendered).toBe(`${brewSnippetsBrewTest}\n`);
	});

	it('converts brew snippet YAML to a string - New Format ', function() {
		const brewSnippetsYAML = {
			snippets : {
				snippets : [
					{
						subsnippets : [
					  		{
								gen  : 'I am the first brew snippet!\n',
								name : 'First Brew Snippet'
							}, {
								gen  : 'I am the second brew Snippet!\n',
								name : 'Second Brew Snippet'
							}, {
		    			    	gen  : 'I am the third brew snippet!\n',
						    	name : 'I am a new-style text snippet'
							}
						]
					}
				]
			},
			styles : {
				snippets : [
					{
						subsnippets : [
							{
								gen  : 'font-weight: bold;\n',
								name : 'I am a Style Snippet',
							}
						]
					}
				]
			}
		};
		const rendered = yamlSnippetsToText(brewSnippetsYAML);
		expect(rendered).toBe(`${brewSnippetsBrewTestSnippetStyleText}\n`);
	});

});