/**
 * INATEL CONNECT - Implementação Estrita da UML sem Dados Pré-Setados
 */

const DB_KEY = 'INATEL_CONNECT_PRODUCTION_DB_V1';
const SESSION_KEY = 'INATEL_CONNECT_ACTIVE_USER_ID';

const emptyDatabase = {
    alunos: [],
    solicitacoes: [],
    sessoes: [],
    avaliacoes: [],
    denuncias: [],
    notificacoes: []
};

let db = loadDatabase();
let activeSessaoId = null;

function loadDatabase() {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
        localStorage.setItem(DB_KEY, JSON.stringify(emptyDatabase));
        return JSON.parse(JSON.stringify(emptyDatabase));
    }
    return JSON.parse(raw);
}

function saveDatabase() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    if (getCurrentUser()) {
        updateStats();
    }
}

function getCurrentUserId() {
    const id = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    return id ? Number(id) : null;
}

function getCurrentUser() {
    const id = getCurrentUserId();
    if (!id) return null;
    return db.alunos.find(a => a.id === id) || null;
}

function getAlunoById(id) {
    return db.alunos.find(a => a.id === Number(id));
}

// ==================== VALIDAÇÃO DE DATA E HORÁRIO FUTURO ====================
function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getCurrentTimeHHMM() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
}

function syncMinHorarioForSelectedDate() {
    const dateInput = document.getElementById('ses-data');
    const timeInput = document.getElementById('ses-horario');
    const hint = document.getElementById('ses-datetime-hint');
    const today = getTodayISO();
    const currentTime = getCurrentTimeHHMM();

    dateInput.min = today;

    if (dateInput.value === today) {
        timeInput.min = currentTime;
        if (timeInput.value && timeInput.value < currentTime) {
            timeInput.value = currentTime;
        }
        hint.innerText = `Para hoje (${today}), escolha um horário a partir de ${currentTime}.`;
    } else if (dateInput.value > today) {
        timeInput.removeAttribute('min');
        hint.innerText = `Data futura selecionada (${dateInput.value}). Qualquer horário é permitido.`;
    } else {
        timeInput.min = currentTime;
        hint.innerText = `Apenas hoje (${today}) a partir de ${currentTime} ou datas futuras são permitidas.`;
    }
}

function isFutureOrCurrentDateTime(dateStr, timeStr) {
    if (!dateStr || !timeStr) return false;
    const selected = new Date(`${dateStr}T${timeStr}:00`);
    const now = new Date();
    // Compara até o minuto atual (zera segundos de 'now')
    now.setSeconds(0, 0);
    return selected.getTime() >= now.getTime();
}

// ==================== AUTENTICAÇÃO (LOGIN & CADASTRO) ====================
function switchAuthTab(tab) {
    const loginForm = document.getElementById('form-login');
    const regForm = document.getElementById('form-register');
    const tabLogin = document.getElementById('tab-login');
    const tabReg = document.getElementById('tab-register');

    document.getElementById('auth-error-msg').classList.add('hidden');
    document.getElementById('register-error-msg').classList.add('hidden');

    if (tab === 'login') {
        loginForm.classList.remove('hidden');
        regForm.classList.add('hidden');
        tabLogin.classList.add('active');
        tabReg.classList.remove('active');
    } else {
        loginForm.classList.add('hidden');
        regForm.classList.remove('hidden');
        tabLogin.classList.remove('active');
        tabReg.classList.add('active');
    }
}

function handleRegister(e) {
    e.preventDefault();
    const nome = document.getElementById('reg-nome').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const curso = document.getElementById('reg-curso').value;
    const modalidade = document.getElementById('reg-modalidade').value;
    const biografia = document.getElementById('reg-bio').value.trim();
    const senha = document.getElementById('reg-senha').value;

    const errBox = document.getElementById('register-error-msg');

    if (senha.length < 8) {
        errBox.innerText = "A senha deve ter no mínimo 8 caracteres.";
        errBox.classList.remove('hidden');
        return;
    }

    const exists = db.alunos.some(a => a.email.toLowerCase() === email);
    if (exists) {
        errBox.innerText = "Já existe um aluno cadastrado com este e-mail.";
        errBox.classList.remove('hidden');
        return;
    }

    const novoAluno = {
        id: Date.now(),
        nome,
        email,
        senha,
        curso,
        bloqueado: false,
        perfil: {
            id: Date.now() + 1,
            biografia,
            modalidadePreferida: modalidade
        },
        habilidades: [],
        interesses: []
    };

    db.alunos.push(novoAluno);
    saveDatabase();

    localStorage.setItem(SESSION_KEY, novoAluno.id);
    e.target.reset();
    checkAuthState();
    showToast(`Bem-vindo ao Inatel Connect, ${novoAluno.nome}!`);
}


// ==================== ALTERAR SENHA ====================
function handleAlterarSenha(e) {
    e.preventDefault();
    const email = document.getElementById('alt-senha-email').value.trim().toLowerCase();
    const senhaAtual = document.getElementById('alt-senha-atual').value;
    const novaSenha = document.getElementById('alt-senha-nova').value;
    const confirmarSenha = document.getElementById('alt-senha-confirmar').value;
    const errBox = document.getElementById('senha-error-msg');

    const aluno = db.alunos.find(a => a.email.toLowerCase() === email);
    if (!aluno || aluno.senha !== senhaAtual) {
        errBox.innerText = "E-mail ou senha atual incorretos.";
        errBox.classList.remove('hidden');
        return;
    }

    if (novaSenha.length < 8) {
        errBox.innerText = "A nova senha deve ter no mínimo 8 caracteres.";
        errBox.classList.remove('hidden');
        return;
    }

    if (novaSenha !== confirmarSenha) {
        errBox.innerText = "A confirmação da nova senha não confere.";
        errBox.classList.remove('hidden');
        return;
    }

    aluno.senha = novaSenha;
    saveDatabase();
    errBox.classList.add('hidden');
    e.target.reset();
    closeModal('modal-alterar-senha');
    showToast("Senha atualizada com sucesso! Agora você já pode entrar com a nova senha.");
}

function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const senha = document.getElementById('login-senha').value;
    const errBox = document.getElementById('auth-error-msg');

    if (senha.length < 8) {
        errBox.innerText = "A senha deve ter no mínimo 8 caracteres.";
        errBox.classList.remove('hidden');
        return;
    }

    const aluno = db.alunos.find(a => a.email.toLowerCase() === email && a.senha === senha);
    if (!aluno) {
        errBox.innerText = "E-mail ou senha inválidos. Verifique seus dados ou crie uma conta.";
        errBox.classList.remove('hidden');
        return;
    }

    errBox.classList.add('hidden');
    localStorage.setItem(SESSION_KEY, aluno.id);
    e.target.reset();
    checkAuthState();
    showToast(`Sessão iniciada como ${aluno.nome}`);
}

function handleLogout() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    checkAuthState();
    showToast("Você saiu da sua conta.");
}

function checkAuthState() {
    const user = getCurrentUser();
    const authScreen = document.getElementById('auth-screen');
    const appShell = document.getElementById('app-shell');

    if (!user) {
        authScreen.classList.remove('hidden');
        appShell.classList.add('hidden');
    } else {
        authScreen.classList.add('hidden');
        appShell.classList.remove('hidden');
        renderAll();
    }
}

// ==================== NOTIFICACAO ====================
function enviarNotificacao(destinatarioId, mensagem, tipo) {
    const nova = {
        id: Date.now() + Math.floor(Math.random() * 100),
        destinatarioId,
        mensagem,
        tipo,
        status: "Não Lida"
    };
    db.notificacoes.unshift(nova);
    saveDatabase();
    renderNotificacoes();
}

function marcarNotificacaoComoLida(id) {
    const notif = db.notificacoes.find(n => n.id === id);
    if (notif) {
        notif.status = "Lida";
        saveDatabase();
        renderNotificacoes();
        showToast("Notificação marcada como lida.");
    }
}

// ==================== ALUNO & PERFILCONHECIMENTO ====================
function handleEditarPerfil(e) {
    e.preventDefault();
    const user = getCurrentUser();
    user.nome = document.getElementById('edit-aluno-nome').value.trim();
    user.email = document.getElementById('edit-aluno-email').value.trim();
    user.curso = document.getElementById('edit-aluno-curso').value;
    user.perfil.biografia = document.getElementById('edit-perfil-bio').value.trim();
    user.perfil.modalidadePreferida = document.getElementById('edit-perfil-modalidade').value;

    saveDatabase();
    renderAll();
    closeModal('modal-editar-perfil');
    showToast("Perfil e disponibilidade atualizados!");
}

function toggleBloquearAluno(id) {
    const user = getCurrentUser();
    const aluno = getAlunoById(id);
    if (!aluno || aluno.id === user.id) return;
    aluno.bloqueado = !aluno.bloqueado;
    saveDatabase();
    renderAlunos();
    showToast(aluno.bloqueado ? `Aluno ${aluno.nome} foi bloqueado.` : `Aluno ${aluno.nome} foi desbloqueado.`);
}

// ==================== HABILIDADE ====================
function openEditarHabilidade(id) {
    const user = getCurrentUser();
    const hab = user.habilidades.find(h => h.id === id);
    if (!hab) return;
    document.getElementById('titulo-modal-habilidade').innerText = "Editar Habilidade";
    document.getElementById('hab-id').value = hab.id;
    document.getElementById('hab-nome').value = hab.nome;
    document.getElementById('hab-categoria').value = hab.categoria;
    document.getElementById('hab-nivel').value = hab.nivel;
    openModal('modal-nova-habilidade');
}

function handleSalvarHabilidade(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const id = document.getElementById('hab-id').value;
    const nome = document.getElementById('hab-nome').value.trim();
    const categoria = document.getElementById('hab-categoria').value;
    const nivel = document.getElementById('hab-nivel').value;

    if (id) {
        const hab = user.habilidades.find(h => h.id === Number(id));
        if (hab) {
            hab.nome = nome;
            hab.categoria = categoria;
            hab.nivel = nivel;
        }
        showToast("Habilidade atualizada!");
    } else {
        user.habilidades.push({
            id: Date.now(),
            nome,
            categoria,
            nivel
        });
        showToast("Nova habilidade adicionada!");
    }

    document.getElementById('hab-id').value = "";
    e.target.reset();
    saveDatabase();
    renderAll();
    closeModal('modal-nova-habilidade');
}

function removerHabilidade(id) {
    const user = getCurrentUser();
    user.habilidades = user.habilidades.filter(h => h.id !== id);
    saveDatabase();
    renderAll();
    showToast("Habilidade removida.");
}

// ==================== INTERESSE ====================
function openEditarInteresse(id) {
    const user = getCurrentUser();
    const item = user.interesses.find(i => i.id === id);
    if (!item) return;
    document.getElementById('titulo-modal-interesse').innerText = "Editar Interesse";
    document.getElementById('int-id').value = item.id;
    document.getElementById('int-assunto').value = item.assunto;
    document.getElementById('int-nivel').value = item.nivelDesejado;
    openModal('modal-novo-interesse');
}

function handleSalvarInteresse(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const id = document.getElementById('int-id').value;
    const assunto = document.getElementById('int-assunto').value.trim();
    const nivelDesejado = document.getElementById('int-nivel').value;

    if (id) {
        const item = user.interesses.find(i => i.id === Number(id));
        if (item) {
            item.assunto = assunto;
            item.nivelDesejado = nivelDesejado;
        }
        showToast("Interesse atualizado!");
    } else {
        user.interesses.push({
            id: Date.now(),
            assunto,
            nivelDesejado
        });
        showToast("Novo interesse adicionado!");
    }

    document.getElementById('int-id').value = "";
    e.target.reset();
    saveDatabase();
    renderAll();
    closeModal('modal-novo-interesse');
}

function removerInteresse(id) {
    const user = getCurrentUser();
    user.interesses = user.interesses.filter(i => i.id !== id);
    saveDatabase();
    renderAll();
    showToast("Interesse removido.");
}

// ==================== SOLICITACAO ====================
function solicitarParaAluno(alunoId) {
    populateSelects();
    document.getElementById('sol-destinatario').value = alunoId;
    openModal('modal-nova-solicitacao');
}

function handleEnviarSolicitacao(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const destinatarioId = Number(document.getElementById('sol-destinatario').value);
    if (!destinatarioId) {
        showToast("Cadastre outro aluno primeiro para enviar uma solicitação.");
        return;
    }
    const tipo = document.getElementById('sol-tipo').value;
    const descricao = document.getElementById('sol-descricao').value.trim();

    const nova = {
        id: Date.now(),
        remetenteId: user.id,
        destinatarioId,
        tipo,
        descricao,
        status: "Pendente",
        dataCriacao: getTodayISO()
    };

    db.solicitacoes.unshift(nova);
    const dest = getAlunoById(destinatarioId);
    enviarNotificacao(destinatarioId, `${user.nome} enviou uma solicitação: ${tipo}.`, "Solicitacao");

    e.target.reset();
    saveDatabase();
    renderSolicitacoes();
    closeModal('modal-nova-solicitacao');
    showToast(`Solicitação enviada para ${dest.nome}!`);
}

function aceitarSolicitacao(id) {
    const user = getCurrentUser();
    const sol = db.solicitacoes.find(s => s.id === id);
    if (!sol) return;
    sol.status = "Aceita";

    const novaSessao = {
        id: Date.now(),
        solicitacaoId: sol.id,
        mentorId: sol.destinatarioId,
        alunoId: sol.remetenteId,
        data: getTodayISO(),
        horario: getCurrentTimeHHMM(),
        duracao: 60,
        modalidade: "Presencial - Biblioteca Inatel",
        status: "Agendada",
        mensagens: [
            {
                id: Date.now() + 1,
                autor: user.nome,
                conteudo: `Solicitação "${sol.tipo}" aceita! Sessão originada.`,
                dataEnvio: new Date().toLocaleString('pt-BR')
            }
        ],
        materiais: []
    };

    db.sessoes.unshift(novaSessao);
    enviarNotificacao(sol.remetenteId, `${user.nome} aceitou sua solicitação #${sol.id}! Uma sessão foi criada.`, "Sessao");
    saveDatabase();
    renderAll();
    showToast("Solicitação aceita e Sessão criada!");
}

function recusarSolicitacao(id) {
    const sol = db.solicitacoes.find(s => s.id === id);
    if (!sol) return;
    sol.status = "Recusada";
    saveDatabase();
    renderSolicitacoes();
    showToast("Solicitação recusada.");
}

function cancelarSolicitacao(id) {
    const sol = db.solicitacoes.find(s => s.id === id);
    if (!sol) return;
    sol.status = "Cancelada";
    saveDatabase();
    renderSolicitacoes();
    showToast("Solicitação cancelada.");
}

// ==================== SESSAO (APENAS DO HORÁRIO ATUAL PRA FRENTE) ====================
function openRemarcarSessao(id) {
    const user = getCurrentUser();
    const ses = db.sessoes.find(s => s.id === id);
    if (!ses) return;
    populateSelects();
    document.getElementById('sessao-error-msg').classList.add('hidden');
    document.getElementById('titulo-modal-sessao').innerText = "Remarcar Sessão";
    document.getElementById('ses-id').value = ses.id;
    document.getElementById('ses-aluno-id').value = ses.alunoId === user.id ? ses.mentorId : ses.alunoId;

    const today = getTodayISO();
    const nowTime = getCurrentTimeHHMM();
    document.getElementById('ses-data').value = ses.data >= today ? ses.data : today;
    document.getElementById('ses-horario').value = (ses.data === today && ses.horario < nowTime) ? nowTime : ses.horario;
    document.getElementById('ses-duracao').value = ses.duracao;
    document.getElementById('ses-modalidade').value = ses.modalidade;
    syncMinHorarioForSelectedDate();
    openModal('modal-agendar-sessao');
}

function handleSalvarSessao(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const id = document.getElementById('ses-id').value;
    const outroAlunoId = Number(document.getElementById('ses-aluno-id').value);
    const errBox = document.getElementById('sessao-error-msg');

    if (!outroAlunoId) {
        showToast("É necessário ter outro aluno cadastrado para agendar uma sessão.");
        return;
    }

    const data = document.getElementById('ses-data').value;
    const horario = document.getElementById('ses-horario').value;
    const duracao = Number(document.getElementById('ses-duracao').value);
    const modalidade = document.getElementById('ses-modalidade').value;

    if (!isFutureOrCurrentDateTime(data, horario)) {
        errBox.innerText = "Não é possível agendar ou remarcar sessões para datas ou horários no passado. Escolha a partir do horário atual.";
        errBox.classList.remove('hidden');
        return;
    }

    errBox.classList.add('hidden');

    if (id) {
        const ses = db.sessoes.find(s => s.id === Number(id));
        if (ses) {
            ses.data = data;
            ses.horario = horario;
            ses.duracao = duracao;
            ses.modalidade = modalidade;
            ses.status = "Remarcada";
        }
        enviarNotificacao(outroAlunoId, `Sessão #${id} remarcada para ${data} às ${horario}.`, "Sessao");
        showToast("Sessão remarcada com sucesso!");
    } else {
        const nova = {
            id: Date.now(),
            solicitacaoId: null,
            mentorId: user.id,
            alunoId: outroAlunoId,
            data,
            horario,
            duracao,
            modalidade,
            status: "Agendada",
            mensagens: [],
            materiais: []
        };
        db.sessoes.unshift(nova);
        enviarNotificacao(outroAlunoId, `${user.nome} agendou uma sessão com você em ${data} às ${horario}.`, "Sessao");
        showToast("Sessão agendada!");
    }

    document.getElementById('ses-id').value = "";
    e.target.reset();
    saveDatabase();
    renderAll();
    closeModal('modal-agendar-sessao');
}

function concluirSessao(id) {
    const ses = db.sessoes.find(s => s.id === id);
    if (!ses) return;
    ses.status = "Concluída";
    saveDatabase();
    renderAll();
    showToast("Sessão marcada como concluída!");
}

function cancelarSessao(id) {
    const ses = db.sessoes.find(s => s.id === id);
    if (!ses) return;
    ses.status = "Cancelada";
    saveDatabase();
    renderAll();
    showToast("Sessão cancelada.");
}

// ==================== MENSAGEM & MATERIALESTUDO ====================
function openDetalhesSessao(id) {
    activeSessaoId = id;
    const ses = db.sessoes.find(s => s.id === id);
    if (!ses) return;
    document.getElementById('detalhe-sessao-titulo').innerText = `Sessão #${ses.id} • ${ses.data} às ${ses.horario} (${ses.modalidade})`;
    renderWorkspaceSessao();
    openModal('modal-detalhes-sessao');
}

function handleEnviarMensagem(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const ses = db.sessoes.find(s => s.id === activeSessaoId);
    if (!ses) return;
    const input = document.getElementById('chat-input-conteudo');
    const conteudo = input.value.trim();
    if (!conteudo) return;

    ses.mensagens.push({
        id: Date.now(),
        autor: user.nome,
        conteudo,
        dataEnvio: new Date().toLocaleString('pt-BR')
    });

    input.value = "";
    saveDatabase();
    renderWorkspaceSessao();
    renderSessoes();
}

function editarMensagem(msgId) {
    const ses = db.sessoes.find(s => s.id === activeSessaoId);
    if (!ses) return;
    const msg = ses.mensagens.find(m => m.id === msgId);
    if (!msg) return;
    const novoTexto = prompt("Editar mensagem:", msg.conteudo);
    if (novoTexto !== null && novoTexto.trim() !== "") {
        msg.conteudo = novoTexto.trim() + " (editada)";
        saveDatabase();
        renderWorkspaceSessao();
        showToast("Mensagem editada.");
    }
}

function handleCompartilharMaterial(e) {
    e.preventDefault();
    const ses = db.sessoes.find(s => s.id === activeSessaoId);
    if (!ses) return;
    const titulo = document.getElementById('mat-titulo').value.trim();
    const tipo = document.getElementById('mat-tipo').value;
    const link = document.getElementById('mat-link').value.trim();

    ses.materiais.push({
        id: Date.now(),
        titulo,
        tipo,
        link
    });

    e.target.reset();
    saveDatabase();
    renderWorkspaceSessao();
    renderSessoes();
    showToast("Material compartilhado!");
}

function removerMaterial(matId) {
    const ses = db.sessoes.find(s => s.id === activeSessaoId);
    if (!ses) return;
    ses.materiais = ses.materiais.filter(m => m.id !== matId);
    saveDatabase();
    renderWorkspaceSessao();
    renderSessoes();
    showToast("Material removido.");
}

// ==================== AVALIACAO ====================
function handleRegistrarAvaliacao(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const sessaoId = Number(document.getElementById('ava-sessao-id').value);
    if (!sessaoId) {
        showToast("Agende ou participe de uma sessão antes de registrar uma avaliação.");
        return;
    }
    const nota = Number(document.getElementById('ava-nota').value);
    const comentario = document.getElementById('ava-comentario').value.trim();

    const ses = db.sessoes.find(s => s.id === sessaoId);
    const avaliadoId = ses ? (ses.mentorId === user.id ? ses.alunoId : ses.mentorId) : user.id;

    db.avaliacoes.unshift({
        id: Date.now(),
        sessaoId,
        autorId: user.id,
        avaliadoId,
        nota,
        comentario,
        data: getTodayISO()
    });

    e.target.reset();
    saveDatabase();
    renderAll();
    closeModal('modal-nova-avaliacao');
    showToast("Avaliação registrada com sucesso!");
}

// ==================== DENUNCIA ====================
function handleRegistrarDenuncia(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const motivo = document.getElementById('den-motivo').value;
    const descricao = document.getElementById('den-descricao').value.trim();

    db.denuncias.unshift({
        id: Date.now(),
        autorId: user.id,
        motivo,
        descricao,
        status: "Em Análise pela Coordenação"
    });

    e.target.reset();
    saveDatabase();
    renderDenuncias();
    showToast("Denúncia registrada.");
}

// ==================== RENDERIZAÇÃO DA INTERFACE ====================
function renderAll() {
    if (!getCurrentUser()) return;
    renderHeaderAndPerfil();
    renderAlunos();
    renderSolicitacoes();
    renderSessoes();
    renderAvaliacoes();
    renderNotificacoes();
    renderDenuncias();
    populateSelects();
    updateStats();
}

function updateStats() {
    document.getElementById('stat-alunos').innerText = db.alunos.filter(a => !a.bloqueado).length;
    document.getElementById('stat-sessoes').innerText = db.sessoes.length;
    const totalMat = db.sessoes.reduce((acc, s) => acc + s.materiais.length, 0);
    document.getElementById('stat-materiais').innerText = totalMat;
    document.getElementById('stat-avaliacoes').innerText = db.avaliacoes.length;
}

function renderHeaderAndPerfil() {
    const user = getCurrentUser();
    const initials = user.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('header-avatar').innerText = initials;
    document.getElementById('header-user-name').innerText = user.nome;
    document.getElementById('header-user-course').innerText = user.curso;
    document.getElementById('footer-logged-user').innerText = `${user.nome} (${user.email})`;

    document.getElementById('perfil-nome-display').innerText = `${user.nome} • ${user.curso}`;
    document.getElementById('perfil-bio-display').innerText = user.perfil.biografia;
    document.getElementById('perfil-modalidade').innerText = `Disponibilidade: ${user.perfil.modalidadePreferida}`;
    document.getElementById('perfil-email').innerText = user.email;

    document.getElementById('edit-aluno-nome').value = user.nome;
    document.getElementById('edit-aluno-email').value = user.email;
    document.getElementById('edit-aluno-curso').value = user.curso;
    document.getElementById('edit-perfil-bio').value = user.perfil.biografia;
    document.getElementById('edit-perfil-modalidade').value = user.perfil.modalidadePreferida;

    const habContainer = document.getElementById('lista-habilidades');
    document.getElementById('count-habilidades').innerText = user.habilidades.length;
    habContainer.innerHTML = user.habilidades.length === 0
        ? `<p style="color:#5c6370;font-size:14px;">Você ainda não adicionou nenhuma habilidade. Clique em "+ Adicionar Habilidade" acima.</p>`
        : user.habilidades.map(h => `
            <div class="list-row-item">
                <div>
                    <strong>${h.nome}</strong>
                    <div style="font-size:12px;color:#5c6370;">${h.categoria} • <b>${h.nivel}</b></div>
                </div>
                <div style="display:flex;gap:6px;">
                    <button class="btn-sm btn-sm-light" onclick="openEditarHabilidade(${h.id})">Editar</button>
                    <button class="btn-sm btn-sm-danger" onclick="removerHabilidade(${h.id})">Remover</button>
                </div>
            </div>
        `).join('');

    const intContainer = document.getElementById('lista-interesses');
    document.getElementById('count-interesses').innerText = user.interesses.length;
    intContainer.innerHTML = user.interesses.length === 0
        ? `<p style="color:#5c6370;font-size:14px;">Nenhum interesse cadastrado ainda. Clique em "+ Adicionar Interesse" acima.</p>`
        : user.interesses.map(i => `
            <div class="list-row-item">
                <div>
                    <strong>${i.assunto}</strong>
                    <div style="font-size:12px;color:#5c6370;">Nível Desejado: <b>${i.nivelDesejado}</b></div>
                </div>
                <div style="display:flex;gap:6px;">
                    <button class="btn-sm btn-sm-light" onclick="openEditarInteresse(${i.id})">Editar</button>
                    <button class="btn-sm btn-sm-danger" onclick="removerInteresse(${i.id})">Remover</button>
                </div>
            </div>
        `).join('');
}

function renderAlunos() {
    const user = getCurrentUser();
    const query = document.getElementById('input-busca-aluno').value.toLowerCase();
    const cursoFilter = document.getElementById('select-filtro-curso').value;
    const container = document.getElementById('grid-alunos');

    const filtrados = db.alunos.filter(a => {
        if (a.id === user.id) return false;
        const matchCurso = !cursoFilter || a.curso === cursoFilter;
        const habsText = a.habilidades.map(h => h.nome.toLowerCase()).join(' ');
        const matchQuery = !query || a.nome.toLowerCase().includes(query) || a.curso.toLowerCase().includes(query) || habsText.includes(query);
        return matchCurso && matchQuery;
    });

    if (filtrados.length === 0) {
        container.innerHTML = `
            <div class="empty-state-box">
                <h4>Nenhum outro aluno encontrado</h4>
                <p>Assim que outros estudantes criarem conta na plataforma, eles aparecerão aqui com suas habilidades e disponibilidade para mentoria.</p>
                <button class="btn-outline" onclick="handleLogout(); switchAuthTab('register');">Cadastrar Outro Aluno para Testar</button>
            </div>
        `;
        return;
    }

    container.innerHTML = filtrados.map(aluno => `
        <div class="card-item ${aluno.bloqueado ? 'blocked-card' : ''}">
            <div>
                <div class="card-top-row">
                    <div>
                        <span style="font-size:12px;font-weight:700;color:#1677ff;">${aluno.curso}</span>
                        <h3 style="font-size:20px;margin-top:2px;">${aluno.nome}</h3>
                        <small style="color:#5c6370;">${aluno.email}</small>
                    </div>
                    ${aluno.bloqueado ? '<span class="status-tag status-bloqueado">Bloqueado</span>' : '<span class="status-tag status-aceita">Ativo</span>'}
                </div>
                <p style="font-size:14px;color:#334155;margin-bottom:10px;">${aluno.perfil.biografia}</p>
                <div style="font-size:12px;color:#5c6370;margin-bottom:8px;"><b>Modalidade:</b> ${aluno.perfil.modalidadePreferida}</div>
                <div class="tags-wrap">
                    ${aluno.habilidades.length > 0
                        ? aluno.habilidades.map(h => `<span class="skill-chip">${h.nome} (${h.nivel})</span>`).join('')
                        : `<span style="font-size:12px;color:#5c6370;">Nenhuma habilidade listada ainda.</span>`
                    }
                </div>
            </div>
            <div class="card-actions">
                ${!aluno.bloqueado ? `<button class="btn-sm btn-sm-dark" onclick="solicitarParaAluno(${aluno.id})">Solicitar Mentoria</button>` : ''}
                <button class="btn-sm btn-sm-danger" onclick="toggleBloquearAluno(${aluno.id})">
                    ${aluno.bloqueado ? 'Desbloquear Aluno' : 'Bloquear Aluno'}
                </button>
            </div>
        </div>
    `).join('');
}

function renderSolicitacoes() {
    const user = getCurrentUser();
    const container = document.getElementById('grid-solicitacoes');
    const minhas = db.solicitacoes.filter(s => s.remetenteId === user.id || s.destinatarioId === user.id);

    if (minhas.length === 0) {
        container.innerHTML = `
            <div class="empty-state-box">
                <h4>Nenhuma solicitação registrada</h4>
                <p>Envie uma solicitação de mentoria ou revisão de projeto para outro aluno cadastrado para iniciar uma sessão.</p>
                <button class="btn-primary" onclick="openModal('modal-nova-solicitacao')">+ Criar Primeira Solicitação</button>
            </div>
        `;
        return;
    }

    container.innerHTML = minhas.map(sol => {
        const rem = getAlunoById(sol.remetenteId);
        const dest = getAlunoById(sol.destinatarioId);
        const statusClass = `status-${sol.status.toLowerCase()}`;
        const isRecebida = sol.destinatarioId === user.id;

        return `
            <div class="card-item">
                <div>
                    <div class="card-top-row">
                        <span style="font-size:12px;font-weight:700;color:#5c6370;">#${sol.id} • ${sol.dataCriacao}</span>
                        <span class="status-tag ${statusClass}">${sol.status}</span>
                    </div>
                    <h3 style="font-size:18px;margin-bottom:6px;">${sol.tipo}</h3>
                    <p style="font-size:14px;color:#334155;margin-bottom:12px;">${sol.descricao}</p>
                    <div style="font-size:12px;color:#5c6370;">
                        <div><b>De:</b> ${rem ? rem.nome : 'Aluno'}</div>
                        <div><b>Para:</b> ${dest ? dest.nome : 'Aluno'}</div>
                    </div>
                </div>
                <div class="card-actions">
                    ${sol.status === 'Pendente' && isRecebida ? `
                        <button class="btn-sm btn-sm-success" onclick="aceitarSolicitacao(${sol.id})">Aceitar (Originar Sessão)</button>
                        <button class="btn-sm btn-sm-danger" onclick="recusarSolicitacao(${sol.id})">Recusar</button>
                    ` : ''}
                    ${sol.status === 'Pendente' ? `
                        <button class="btn-sm btn-sm-light" onclick="cancelarSolicitacao(${sol.id})">Cancelar</button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function renderSessoes() {
    const user = getCurrentUser();
    const container = document.getElementById('grid-sessoes');
    const minhas = db.sessoes.filter(s => s.mentorId === user.id || s.alunoId === user.id);

    if (minhas.length === 0) {
        container.innerHTML = `
            <div class="empty-state-box dark-empty">
                <h4>Nenhuma sessão agendada</h4>
                <p>Aceite uma solicitação recebida ou agende diretamente uma sessão de estudos para liberar o chat e o compartilhamento de materiais.</p>
                <button class="btn-white" onclick="openModal('modal-agendar-sessao')">+ Agendar Sessão Agora</button>
            </div>
        `;
        return;
    }

    container.innerHTML = minhas.map(ses => {
        const mentor = getAlunoById(ses.mentorId);
        const aluno = getAlunoById(ses.alunoId);
        const statusClass = ses.status === 'Concluída' ? 'status-concluida' : (ses.status === 'Cancelada' ? 'status-cancelada' : 'status-agendada');

        return `
            <div class="card-item dark-card">
                <div>
                    <div class="card-top-row">
                        <span style="font-size:12px;font-weight:700;color:#60a5fa;">SESSÃO #${ses.id} • ${ses.duracao} MIN</span>
                        <span class="status-tag ${statusClass}">${ses.status}</span>
                    </div>
                    <h3 style="font-size:20px;margin-bottom:6px;">${ses.data} às ${ses.horario}</h3>
                    <p style="font-size:13px;color:#94a3b8;margin-bottom:12px;">${ses.modalidade}</p>
                    <div style="font-size:13px;color:#e2e8f0;margin-bottom:12px;">
                        <div><b>Mentor:</b> ${mentor ? mentor.nome : '-'}</div>
                        <div><b>Participante:</b> ${aluno ? aluno.nome : '-'}</div>
                    </div>
                    <div style="font-size:12px;color:#93c5fd;">
                        💬 ${ses.mensagens.length} mensagens • 📚 ${ses.materiais.length} materiais compartilhados
                    </div>
                </div>
                <div class="card-actions">
                    <button class="btn-sm btn-white" onclick="openDetalhesSessao(${ses.id})">Chat & Materiais</button>
                    ${ses.status !== 'Concluída' && ses.status !== 'Cancelada' ? `
                        <button class="btn-sm btn-sm-light" onclick="openRemarcarSessao(${ses.id})">Remarcar</button>
                        <button class="btn-sm btn-sm-success" onclick="concluirSessao(${ses.id})">Concluir</button>
                        <button class="btn-sm btn-sm-danger" onclick="cancelarSessao(${ses.id})">Cancelar</button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function renderWorkspaceSessao() {
    const ses = db.sessoes.find(s => s.id === activeSessaoId);
    if (!ses) return;

    const chatBox = document.getElementById('chat-mensagens-lista');
    chatBox.innerHTML = ses.mensagens.length === 0
        ? `<p style="color:#5c6370;font-size:13px;">Nenhuma mensagem nesta sessão ainda.</p>`
        : ses.mensagens.map(m => `
            <div class="msg-bubble">
                <strong>${m.autor}:</strong> ${m.conteudo}
                <div class="msg-meta">
                    <span>${m.dataEnvio}</span>
                    <a href="javascript:void(0)" onclick="editarMensagem(${m.id})" style="color:#1677ff;">Editar</a>
                </div>
            </div>
        `).join('');

    const matBox = document.getElementById('sessao-materiais-lista');
    matBox.innerHTML = ses.materiais.length === 0
        ? `<p style="color:#5c6370;font-size:13px;">Nenhum material compartilhado.</p>`
        : ses.materiais.map(mat => `
            <div class="list-row-item" style="padding:10px;">
                <div>
                    <strong style="font-size:13px;">${mat.titulo}</strong>
                    <div style="font-size:11px;color:#5c6370;">${mat.tipo} • <a href="${mat.link}" target="_blank">Abrir Link</a></div>
                </div>
                <button class="btn-sm btn-sm-danger" onclick="removerMaterial(${mat.id})">X</button>
            </div>
        `).join('');
}

function renderAvaliacoes() {
    const container = document.getElementById('grid-avaliacoes');

    if (db.avaliacoes.length === 0) {
        container.innerHTML = `
            <div class="empty-state-box">
                <h4>Nenhuma avaliação publicada</h4>
                <p>Após participar de uma sessão de mentoria, registre sua nota e comentário para construir a reputação acadêmica na plataforma.</p>
                <button class="btn-primary" onclick="openModal('modal-nova-avaliacao')">+ Registrar Primeira Avaliação</button>
            </div>
        `;
        return;
    }

    container.innerHTML = db.avaliacoes.map(ava => {
        const autor = getAlunoById(ava.autorId);
        const avaliado = getAlunoById(ava.avaliadoId);
        const stars = "★".repeat(ava.nota) + "☆".repeat(5 - ava.nota);

        return `
            <div class="card-item">
                <div>
                    <div class="card-top-row">
                        <span style="color:#f59e0b;font-size:18px;letter-spacing:2px;">${stars}</span>
                        <span style="font-size:12px;color:#5c6370;">${ava.data}</span>
                    </div>
                    <p style="font-size:15px;font-weight:500;margin:10px 0;">"${ava.comentario}"</p>
                </div>
                <div style="font-size:12px;color:#5c6370;border-top:1px solid #e6e8ec;padding-top:10px;">
                    <b>Avaliado:</b> ${avaliado ? avaliado.nome : 'Aluno'} • <b>Por:</b> ${autor ? autor.nome : 'Aluno'} (Sessão #${ava.sessaoId})
                </div>
            </div>
        `;
    }).join('');
}

function renderNotificacoes() {
    const user = getCurrentUser();
    const minhas = db.notificacoes.filter(n => !n.destinatarioId || n.destinatarioId === user.id);
    const unreadCount = minhas.filter(n => n.status === "Não Lida").length;
    document.getElementById('badge-notif').innerText = unreadCount;

    const list = document.getElementById('lista-notificacoes');
    list.innerHTML = minhas.length === 0
        ? `<p style="color:#5c6370;font-size:14px;">Você não possui notificações no momento.</p>`
        : minhas.map(n => `
            <div class="list-row-item" style="${n.status === 'Não Lida' ? 'border-left:4px solid #1677ff;' : 'opacity:0.7;'}">
                <div>
                    <span style="font-size:11px;font-weight:700;color:#1677ff;">${n.tipo.toUpperCase()} • ${n.status}</span>
                    <div style="font-size:13px;margin-top:2px;">${n.mensagem}</div>
                </div>
                ${n.status === 'Não Lida' ? `<button class="btn-sm btn-sm-dark" onclick="marcarNotificacaoComoLida(${n.id})">Marcar Lida</button>` : ''}
            </div>
        `).join('');
}

function renderDenuncias() {
    const user = getCurrentUser();
    const minhas = db.denuncias.filter(d => d.autorId === user.id);
    const list = document.getElementById('lista-denuncias');
    list.innerHTML = minhas.length === 0
        ? `<p style="color:#5c6370;font-size:13px;">Nenhuma denúncia registrada por você.</p>`
        : minhas.map(d => `
            <div class="list-row-item">
                <div>
                    <strong style="font-size:13px;">#${d.id} - ${d.motivo}</strong>
                    <div style="font-size:12px;color:#5c6370;">${d.descricao}</div>
                </div>
                <span class="status-tag status-pendente">${d.status}</span>
            </div>
        `).join('');
}

function populateSelects() {
    const user = getCurrentUser();
    if (!user) return;
    const outrosAlunos = db.alunos.filter(a => a.id !== user.id && !a.bloqueado);
    const optionsHtml = outrosAlunos.length > 0
        ? outrosAlunos.map(a => `<option value="${a.id}">${a.nome} (${a.curso})</option>`).join('')
        : `<option value="">Nenhum outro aluno cadastrado ainda</option>`;

    document.getElementById('sol-destinatario').innerHTML = optionsHtml;
    document.getElementById('ses-aluno-id').innerHTML = optionsHtml;

    const minhasSessoes = db.sessoes.filter(s => s.mentorId === user.id || s.alunoId === user.id);
    const sessoesOptions = minhasSessoes.length > 0
        ? minhasSessoes.map(s => `<option value="${s.id}">Sessão #${s.id} - ${s.data} (${s.status})</option>`).join('')
        : `<option value="">Nenhuma sessão disponível para avaliar</option>`;
    document.getElementById('ava-sessao-id').innerHTML = sessoesOptions;
}

// ==================== UTILITÁRIOS DE MODAL & UI ====================
function openModal(id) {
    if (id === 'modal-alterar-senha') {
        document.getElementById('senha-error-msg').classList.add('hidden');
        const currentUser = getCurrentUser();
        if (currentUser) {
            document.getElementById('alt-senha-email').value = currentUser.email;
        }
    }
    if (id === 'modal-nova-habilidade' && !document.getElementById('hab-id').value) {
        document.getElementById('titulo-modal-habilidade').innerText = "Adicionar Habilidade";
    }
    if (id === 'modal-novo-interesse' && !document.getElementById('int-id').value) {
        document.getElementById('titulo-modal-interesse').innerText = "Adicionar Interesse";
    }
    if (id === 'modal-agendar-sessao') {
        document.getElementById('sessao-error-msg').classList.add('hidden');
        if (!document.getElementById('ses-id').value) {
            document.getElementById('titulo-modal-sessao').innerText = "Agendar Sessão";
            const today = getTodayISO();
            const nowTime = getCurrentTimeHHMM();
            document.getElementById('ses-data').value = today;
            document.getElementById('ses-horario').value = nowTime;
        }
        syncMinHorarioForSelectedDate();
    }
    populateSelects();
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    if (id === 'modal-nova-habilidade') document.getElementById('hab-id').value = "";
    if (id === 'modal-novo-interesse') document.getElementById('int-id').value = "";
    if (id === 'modal-agendar-sessao') document.getElementById('ses-id').value = "";
}

function scrollToSection(id) {
    document.getElementById(id).scrollIntoView({ behavior: 'smooth' });
}

function showToast(msg) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerText = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}

document.addEventListener('DOMContentLoaded', checkAuthState);
