import { hbfm } from 'marked-hbfm';

test('Check Using Index Anchor. No Index, A Topic, No Subtopic', function() {
	const source=`#there\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('<a id="p0_there" data-topic="there" data-index="Index:"></a>');
});

test('Check Using Index Anchor. No Index, A Topic, A Subtopic', function() {
	const source=`#there/hereweare\n\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('<a id="p0_hereweare" data-topic="there" data-subtopic="hereweare" data-index="Index:"></a>');
});

test('Check Using Index Anchor. An Index, A Topic, No Subtopic', function() {
	const source=`#My Index:there\n\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('<a id="p0_there" data-topic="there" data-index="My Index"></a>');
});

test('Check Using Index Anchor. An Index, A Topic, A Subtopic', function() {
	const source=`#My Index:there/hereweare\n\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('<a id="p0_hereweare" data-topic="there" data-subtopic="hereweare" data-index="My Index"></a>');
});

test('Check Using Index Anchor. An Index, A Topic, A Subtopic - Crossreferenced with No Index, A Topic, No Subtopic', function() {
	const source=`#My Index:there/hereweare|Crossreference\n\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('');
});

test('Check Using Index Anchor. An Index, A Topic, A Subtopic - Crossreferenced with No Index, A Topic, A Subtopic', function() {
	const source=`#My Index:there/hereweare|Crossreference/CrossSub\n\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('');
});

test('Check Using Index Anchor. An Index, A Topic, A Subtopic - Crossreferenced with An Index, A Topic, No Subtopic', function() {
	const source=`#My Index:there/hereweare|Cross Index:Crossreference\n\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('');
});

test('Check Using Index Anchor. An Index, A Topic, A Subtopic - Crossreferenced with An Index, A Topic, A Subtopic', function() {
	const source=`#My Index:there/hereweare|Cross Index:Crossreference/CrossSub\n\n`;
	const rendered = Markdown.render(source);
	expect(rendered).toBe('');
});