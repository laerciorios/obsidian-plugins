import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { keepNewestDescriptions } from '../src/feeds/cache';
import { chapterLines, chaptersOf, escapeMarkdown, guestsOf, htmlToText, summaryOf, withChapters, withDescription } from '../src/episodes/description';
import type { FeedItem } from '../src/types';

/** Invented descriptions in the shapes the real feeds use. */

const NETWORK_HTML =
	'<p>Apoie a Sala de Controle\u2060: <a href="https://apoio.example"><u>Apoio</u></a> | <a href="https://loja.example">Loja</a></p>' +
	'<p>MARCAÇÕES DE TEMPO</p><ul><li><p>(0:00:00) - Abertura</p></li><li><p>(0:07:25) - Demissões na Fábrica &amp; o destino da Lagoa</p></li>' +
	'<li><p>(1:05:44) - Robôs Unidos será encerrado</p></li></ul><p>CRÉDITOS</p><ul><li><p>Apresentação: Fulana</p></li></ul>';

const BREAKS_HTML =
	'(00:00:00) Abertura e primeiro giro<br />\n(00:21:01) Coluna aberta: eleições na Lua<br />\n(01:47:15) Semana na história<br />\n<br />\n' +
	'Quatro eleições em dez dias!<br /><br />Mas, principalmente, o resto.';

const BLOCKS_HTML =
	'Recebemos Fulana para falar de martelos.<!-- extensão --><br /><strong>Blocos</strong><ul><li>00:11:49: Feira de jogos</li><li>00:19:07: Cometa adiado</li><li>01:38:27: Lagoa Funda</li></ul>';

const PLAIN = 'Conversa sobre sementes.\n\n00:01:04 - Introdução\n00:03:31 - Apresentação dos convidados\n00:20:49 - Como surge a horta';

describe('htmlToText', () => {
	it('paragraphs, line breaks and list items; tags and comments go, entities are decoded', () => {
		const text = htmlToText(NETWORK_HTML);
		assert.equal(
			text,
			[
				'Apoie a Sala de Controle : Apoio | Loja',
				'',
				'MARCAÇÕES DE TEMPO',
				'',
				'- (0:00:00) - Abertura',
				'- (0:07:25) - Demissões na Fábrica & o destino da Lagoa',
				'- (1:05:44) - Robôs Unidos será encerrado',
				'',
				'CRÉDITOS',
				'',
				'- Apresentação: Fulana',
			].join('\n'),
		);
		assert.equal(htmlToText(BLOCKS_HTML).split('\n')[0], 'Recebemos Fulana para falar de martelos.');
		assert.equal(htmlToText('Caf&eacute; &#233; &#xE9;'), 'Caf&eacute; é é');
	});

	it('keeps the line breaks of plain text and cuts very long descriptions', () => {
		assert.equal(htmlToText(PLAIN), PLAIN);
		assert.ok(htmlToText('a'.repeat(6000)).length <= 5001);
	});
});

describe('chapters', () => {
	it('reads the four shapes, zero-padded', () => {
		assert.deepEqual(chaptersOf(htmlToText(NETWORK_HTML)), [
			{ time: '00:00:00', title: 'Abertura' },
			{ time: '00:07:25', title: 'Demissões na Fábrica & o destino da Lagoa' },
			{ time: '01:05:44', title: 'Robôs Unidos será encerrado' },
		]);
		assert.deepEqual(
			chaptersOf(htmlToText(BREAKS_HTML)).map((chapter) => chapter.time),
			['00:00:00', '00:21:01', '01:47:15'],
		);
		assert.deepEqual(chaptersOf(htmlToText(BLOCKS_HTML))[0], { time: '00:11:49', title: 'Feira de jogos' });
		assert.deepEqual(chaptersOf(PLAIN)[2], { time: '00:20:49', title: 'Como surge a horta' });
	});

	it('a single timestamp, or numbers that are not times, are no list', () => {
		assert.deepEqual(chaptersOf('Começa às 10:30 - abertura'), []);
		assert.deepEqual(chaptersOf('12:75 - nada\n99:99 - nada'), []);
	});

	it('the summary drops the chapters and the label above them', () => {
		assert.equal(summaryOf(htmlToText(NETWORK_HTML)), 'Apoie a Sala de Controle : Apoio | Loja\n\nCRÉDITOS\n\n- Apresentação: Fulana');
		assert.equal(summaryOf(htmlToText(BLOCKS_HTML)), 'Recebemos Fulana para falar de martelos.');
		assert.equal(summaryOf('Sem capítulos.'), 'Sem capítulos.');
	});

	it('chapter lines are escaped', () => {
		assert.deepEqual(chapterLines([{ time: '00:01:00', title: 'O #1 e [[outro]]' }]), ['- [00:01:00] O \\#1 e \\[\\[outro\\]\\]']);
	});
});

describe('guestsOf', () => {
	it('"Convidados:" with descriptions after each name', () => {
		const text =
			'Convidados: Ana Lima, colunista e repórter do Diário da Serra e autora do blog Horta 2.0, e Bruno Reis, professor de Botânica da UFX. Na noite de terça-feira, o síndico falou.';
		assert.deepEqual(guestsOf(text, 'Título'), ['Ana Lima', 'Bruno Reis']);
	});

	it('"Convidado:" with one name, and names without descriptions', () => {
		assert.deepEqual(guestsOf('Convidado: Thiago Zicman de Barros, pesquisador e autor do livro "Hortas". Quando…', ''), ['Thiago Zicman de Barros']);
		assert.deepEqual(guestsOf('Convidadas: Carla Dias e Dora Melo.', ''), ['Carla Dias', 'Dora Melo']);
	});

	it('"(com …)" at the end of the title', () => {
		assert.deepEqual(guestsOf('', '#30 - Menina e o Baú: um jogo sem pressa (com Estúdio Lontra e Dona Coruja)'), ['Estúdio Lontra', 'Dona Coruja']);
	});

	it('nothing without a label', () => {
		assert.deepEqual(guestsOf('Ana Lima, analista, e Bruno Reis, diplomata. Os olhos do mundo…', 'Sem convidados'), []);
	});
});

describe('note body', () => {
	const TEMPLATE = '## Em uma frase\n\n## O que fica\n- \n\n## Trechos\n- [00:00] \n\n## Para ir atrás\n- \n';

	it('chapters take the place of the empty bullets under the chapters heading', () => {
		const body = withChapters(TEMPLATE, ['- [00:00:00] Abertura', '- [00:21:01] Coluna']);
		assert.equal(body, '## Em uma frase\n\n## O que fica\n- \n\n## Trechos\n- [00:00:00] Abertura\n- [00:21:01] Coluna\n\n## Para ir atrás\n- \n');
		assert.equal(withChapters('## Em uma frase\n', ['- [00:01] A']), '## Em uma frase\n\n## Trechos\n- [00:01] A\n');
		assert.equal(withChapters(TEMPLATE, []), TEMPLATE);
	});

	it('the description goes last, escaped', () => {
		assert.equal(withDescription('## Para ir atrás\n- \n', 'Texto.'), '## Para ir atrás\n- \n\n## Descrição do feed\n\nTexto.\n');
		const body = withDescription('## Em uma frase\n', 'Leia #hashtag e [[link]].\n\n- item');
		assert.equal(body, '## Em uma frase\n\n## Descrição do feed\n\nLeia \\#hashtag e \\[\\[link\\]\\].\n\n- item\n');
		assert.equal(withDescription('## X\n', '  '), '## X\n');
	});
});

describe('escapeMarkdown', () => {
	it('syntax becomes literal; bare URLs stay readable', () => {
		assert.equal(escapeMarkdown('<b>x</b> $y$ %%c%% ==h== ^ref'), '\\<b\\>x\\</b\\> \\$y\\$ \\%\\%c\\%\\% \\=\\=h\\=\\= \\^ref');
		assert.equal(escapeMarkdown('Veja https://a.example/x_y?a=1 e _isso_'), 'Veja https://a.example/x_y?a=1 e \\_isso\\_');
		assert.equal(escapeMarkdown('1. não é lista\n> nem citação'), '1\\. não é lista\n\\> nem citação');
	});
});

describe('cache keeps the newest descriptions', () => {
	it('by date, the others lose theirs', () => {
		const item = (key: string, date: number): FeedItem => ({ key, title: key, number: null, date, link: '', image: '', duration: null, description: `d-${key}` });
		const kept = keepNewestDescriptions([item('a', 1), item('b', 3), item('c', 2)], 2);
		assert.deepEqual(
			kept.map((entry) => entry.description),
			['', 'd-b', 'd-c'],
		);
	});
});
