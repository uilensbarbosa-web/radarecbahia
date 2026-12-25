let todasNoticias = [];

function classificarNoticia(titulo) {
    // Sem acentos e por palavra inteira, para "sai" não casar com "Saiba"
    const t = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/\b(renov\w*|estende\w*|amplia contrato)\b/.test(t)) {
        return { tipo: 'renovacao', label: '✍️ Renovação' };
    }
    if (/\b(saida|sai|empresta|emprestad[oa]|rescinde\w*|rescisao|vende\w*|venda|deixa o (bahia|esquadrao))\b/.test(t)) {
        return { tipo: 'saida', label: '📤 Saída / Empréstimo' };
    }
    return { tipo: 'chegada', label: '📥 Chegada / Rumor' };
}

// Cria um elemento usando textContent, para texto externo nunca virar HTML
function criar(tag, texto, classe) {
    const el = document.createElement(tag);
    if (texto) el.textContent = texto;
    if (classe) el.className = classe;
    return el;
}

async function carregarNoticias() {
    const statusEl = document.getElementById('status');

    try {
        const resposta = await fetch('/noticias');
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

        const listaBruta = await resposta.json();

        if (Array.isArray(listaBruta) && listaBruta.length > 0) {
            todasNoticias = listaBruta.map(item => ({ ...item, ...classificarNoticia(item.titulo) }));
            statusEl.style.display = 'none';
            // Respeita o filtro que o usuário já tenha escolhido durante o carregamento
            document.querySelector('.filtros button.ativo').click();
        } else {
            statusEl.innerText = '⚠️ Nenhuma movimentação encontrada nos portais no momento.';
        }
    } catch (erro) {
        statusEl.innerText = `⚠️ Não foi possível carregar as notícias (${erro.message}).`;
    }
}

function renderizarNoticias(lista) {
    const grid = document.getElementById('grid-noticias');
    grid.innerHTML = '';

    if (lista.length === 0) {
        grid.innerHTML = '<p style="color: #adb5bd;">Nenhuma notícia encontrada nesta categoria.</p>';
        return;
    }

    lista.forEach(n => {
        const card = criar('div', '', `card ${n.tipo}`);

        const topo = criar('div');
        topo.append(criar('span', n.label, 'badge'), criar('h3', n.titulo));

        const rodape = criar('div', '', 'card-footer');
        const link = criar('a', 'Ler matéria ↗');
        link.href = n.link;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        rodape.append(criar('span', `📰 ${n.fonte} • ${n.data}`), link);

        card.append(topo, rodape);
        grid.appendChild(card);
    });
}

function filtrar(categoria, botao) {
    document.querySelectorAll('.filtros button').forEach(b => b.classList.remove('ativo'));
    botao.classList.add('ativo');

    if (categoria === 'todas') {
        renderizarNoticias(todasNoticias);
    } else {
        renderizarNoticias(todasNoticias.filter(n => n.tipo === categoria));
    }
}

const CHAVE_COMENTARIOS = 'radar_bahia_comentarios';

function lerComentarios() {
    try {
        const salvos = JSON.parse(localStorage.getItem(CHAVE_COMENTARIOS));
        return Array.isArray(salvos) ? salvos : [];
    } catch {
        return [];
    }
}

function carregarComentarios() {
    const salvos = lerComentarios();
    const lista = document.getElementById('lista-comentarios');
    lista.innerHTML = '';

    if (salvos.length === 0) {
        lista.appendChild(criar('p', 'Nenhum comentário ainda. Seja o primeiro!', 'aviso-local'));
        return;
    }

    salvos.forEach(c => {
        const item = criar('div', '', 'comentario-item');
        const topo = criar('div', '', 'comentario-topo');
        topo.append(criar('strong', c.nome), criar('span', c.data));
        item.append(topo, criar('p', c.texto));
        lista.appendChild(item);
    });
}

function adicionarComentario() {
    const nomeInput = document.getElementById('nome-usuario');
    const textoInput = document.getElementById('texto-comentario');
    const nome = nomeInput.value.trim() || 'Torcedor Tricolor';
    const texto = textoInput.value.trim();

    if (!texto) return alert('Escreva um comentário antes de publicar!');

    const salvos = lerComentarios();
    const agora = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    salvos.unshift({ nome, texto, data: agora });

    try {
        localStorage.setItem(CHAVE_COMENTARIOS, JSON.stringify(salvos));
    } catch {
        return alert('Não foi possível salvar o comentário neste navegador.');
    }

    nomeInput.value = '';
    textoInput.value = '';
    carregarComentarios();
}

carregarNoticias();
carregarComentarios();
