const FONTES = [
    {
        // Fonte principal: Google Notícias (reúne vários portais; título vem como "Manchete - Portal")
        nome: 'Google Notícias',
        url: 'https://news.google.com/rss/search?q=' +
            encodeURIComponent('"Bahia" (contrata OR reforço OR renova OR empréstimo OR negocia OR "mercado da bola") futebol when:30d') +
            '&hl=pt-BR&gl=BR&ceid=BR:pt-419'
    },
    // Fontes extras: se alguma falhar, as outras continuam funcionando
    { nome: 'Bahia Notícias', url: 'https://www.bahianoticias.com.br/esportes/rss.xml' },
    { nome: 'Futebol Baiano', url: 'https://futebolbahiano.org/feed/' }
];

const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const MENCIONA_BAHIA = /\b(bahia|esquadrao)\b/;
const MERCADO = /\b(contrat\w*|reforco\w*|renov\w*|emprest\w*|negoci\w*|acert[aou]\w*|anunci\w*|sondag\w*|sonda|proposta|alvo|interess\w*|vend[aeiu]\w*|rescis\w*|rescind\w*|saida|sai|assina\w*|janela|mercado|transfer\w*|deixa\w*|estende|amplia)\b/;

function limparTexto(str) {
    const entidades = { quot: '"', apos: "'", amp: '&', lt: '<', gt: '>', nbsp: ' ' };
    return str
        .replace(/<!\[CDATA\[|\]\]>/g, '')
        .replace(/<[^>]+>/g, '')
        .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
        .replace(/&(quot|apos|amp|lt|gt|nbsp);/g, (_, n) => entidades[n])
        .trim();
}

function campo(item, tag) {
    const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
    return m ? limparTexto(m[1]) : '';
}

async function lerFonte({ nome, url }) {
    const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RadarECBahia/1.0)' },
        signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error(`${nome}: HTTP ${res.status}`);
    const xml = await res.text();
    if (!/<rss|<feed|<channel/i.test(xml)) throw new Error(`${nome}: resposta não é RSS`);

    return xml.split(/<item[\s>]/).slice(1).map((item) => {
        let titulo = campo(item, 'title');
        let fonte = nome;
        const portal = campo(item, 'source');
        if (portal) {
            fonte = portal;
            if (titulo.endsWith(` - ${portal}`)) titulo = titulo.slice(0, -(portal.length + 3));
        }
        const data = new Date(campo(item, 'pubDate'));
        return { titulo, link: campo(item, 'link'), fonte, timestamp: data.getTime() || 0 };
    });
}

export async function onRequest() {
    const resultados = await Promise.allSettled(FONTES.map(lerFonte));
    resultados
        .filter((r) => r.status === 'rejected')
        .forEach((r) => console.warn('Falha na fonte:', r.reason.message));

    // Se todas as fontes falharem, avisa o erro em vez de fingir que não há notícias
    if (resultados.every((r) => r.status === 'rejected')) {
        return new Response(JSON.stringify({ erro: 'Fontes indisponíveis' }), {
            status: 502,
            headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
        });
    }

    const vistos = new Set();
    const noticias = resultados
        .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
        .filter((n) => {
            const t = semAcento(n.titulo);
            if (!/^https?:\/\//.test(n.link) || !MENCIONA_BAHIA.test(t) || !MERCADO.test(t)) return false;
            if (vistos.has(t)) return false;
            vistos.add(t);
            return true;
        })
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 24)
        .map(({ timestamp, ...n }) => ({
            ...n,
            data: timestamp
                ? new Date(timestamp).toLocaleDateString('pt-BR', { timeZone: 'America/Bahia' })
                : 'Recente'
        }));

    return new Response(JSON.stringify(noticias), {
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=300'
        }
    });
}
