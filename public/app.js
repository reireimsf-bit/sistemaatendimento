const API_URL = '/api/atendimentos';
const API_ATENDENTES_URL = '/api/atendentes';

// Mobile Menu
const menuToggle = document.getElementById('menuToggle');
const sidebar = document.getElementById('sidebar');

if (menuToggle && sidebar) {
  menuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('open');
  });
}

// Formatters
const formatCurrency = (value) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

const formatDate = (dateString) => {
  if (!dateString) return '';
  const [year, month, day] = dateString.split('-');
  return `${day}/${month}/${year}`;
};

// Toast
const showToast = (message, isError = false) => {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `toast show ${isError ? 'error' : ''}`;
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
};

// --- LOGIC FOR INDEX.HTML (Cadastro) ---
const cadastroForm = document.getElementById('cadastroForm');
const statusSelect = document.getElementById('status');

if (statusSelect) {
  statusSelect.addEventListener('change', (e) => {
    statusSelect.classList.remove('status-pago', 'status-naopago');
    if (e.target.value === 'Pago') {
      statusSelect.classList.add('status-pago');
    } else if (e.target.value === 'Não Pago') {
      statusSelect.classList.add('status-naopago');
    }
  });
}

const loadAtendentesParaSelect = async () => {
  const selectAtendente = document.getElementById('atendente');
  if (!selectAtendente || selectAtendente.tagName !== 'SELECT') return;

  try {
    const res = await fetch(API_ATENDENTES_URL);
    const atendentes = await res.json();
    
    selectAtendente.innerHTML = '<option value="" disabled selected>Selecione um atendente...</option>';
    
    if (atendentes.length === 0) {
      selectAtendente.innerHTML = '<option value="" disabled selected>Nenhum atendente cadastrado</option>';
    } else {
      atendentes.forEach(a => {
        const option = document.createElement('option');
        option.value = a.nome;
        option.textContent = a.nome;
        selectAtendente.appendChild(option);
      });
    }
  } catch (error) {
    console.error('Erro ao carregar atendentes', error);
  }
};

if (cadastroForm) {
  loadAtendentesParaSelect();
  cadastroForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Basic validation
    let hasError = false;
    const inputs = cadastroForm.querySelectorAll('input, select');
    inputs.forEach(input => {
      input.classList.remove('error');
      if (!input.value) {
        input.classList.add('error');
        hasError = true;
      }
    });

    if (hasError) {
      showToast('Preencha todos os campos corretamente.', true);
      return;
    }

    const data = {
      data: document.getElementById('data').value,
      atendente: document.getElementById('atendente').value,
      cliente: document.getElementById('cliente').value,
      status: document.getElementById('status').value,
      servico: document.getElementById('servico').value,
      valor: parseFloat(document.getElementById('valor').value),
      cidade: document.getElementById('cidade').value,
      estado: document.getElementById('estado').value,
    };

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      if (response.ok) {
        showToast('Atendimento salvo com sucesso!');
        cadastroForm.reset();
        if (statusSelect) statusSelect.classList.remove('status-pago', 'status-naopago');
      } else {
        throw new Error('Erro ao salvar');
      }
    } catch (error) {
      console.error(error);
      showToast('Erro ao salvar o atendimento.', true);
    }
  });
}

// --- LOGIC FOR CONTROLE.HTML (Dashboard) ---
const listContainer = document.getElementById('atendimentos-list');
let allData = [];
let chartInstance = null;

if (listContainer) {
  // Elements
  const mTotal = document.getElementById('metric-total');
  const mPagos = document.getElementById('metric-pagos');
  const mNaoPagos = document.getElementById('metric-naopagos');
  const mRecebido = document.getElementById('metric-recebido');
  const mAReceber = document.getElementById('metric-areceber');
  
  const fCliente = document.getElementById('filter-cliente');
  const fAtendente = document.getElementById('filter-atendente');
  const fData = document.getElementById('filter-data');
  const pills = document.querySelectorAll('.pill');
  let currentStatusFilter = 'Todos';

  const initControle = async () => {
    try {
      const res = await fetch(API_URL);
      allData = await res.json();
      // Sort by date (newest first)
      allData.sort((a, b) => new Date(b.data) - new Date(a.data));
      applyFilters();
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      showToast('Erro ao carregar dados da API.', true);
    }
  };

  const updateDashboard = (filteredData) => {
    const total = filteredData.length;
    const pagos = filteredData.filter(d => d.status === 'Pago');
    const naoPagos = filteredData.filter(d => d.status === 'Não Pago');
    
    const vRecebido = pagos.reduce((acc, curr) => acc + (curr.valor || 0), 0);
    const vAReceber = naoPagos.reduce((acc, curr) => acc + (curr.valor || 0), 0);

    mTotal.textContent = total;
    mPagos.textContent = pagos.length;
    mNaoPagos.textContent = naoPagos.length;
    mRecebido.textContent = formatCurrency(vRecebido);
    mAReceber.textContent = formatCurrency(vAReceber);

    updateChart(filteredData);
  };

  const updateChart = (filteredData) => {
    const atendentesCount = {};
    filteredData.forEach(d => {
      atendentesCount[d.atendente] = (atendentesCount[d.atendente] || 0) + 1;
    });

    const labels = Object.keys(atendentesCount);
    const data = Object.values(atendentesCount);

    const ctx = document.getElementById('atendentesChart');
    if (!ctx) return;

    if (chartInstance) {
      chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Nº de Atendimentos',
          data: data,
          backgroundColor: '#3C3B6E',
          hoverBackgroundColor: '#B22234',
          borderRadius: 8,
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 } }
        }
      }
    });
  };

  const renderList = (filteredData) => {
    listContainer.innerHTML = '';
    
    if (filteredData.length === 0) {
      listContainer.innerHTML = '<div class="empty-state">Nenhum atendimento encontrado.</div>';
      return;
    }

    filteredData.forEach(item => {
      const card = document.createElement('div');
      card.className = 'card list-item interactive';
      
      const isPago = item.status === 'Pago';
      const badgeClass = isPago ? 'pago' : 'naopago';

      card.innerHTML = `
        <div class="list-item-details">
          <div><strong>Data</strong>${formatDate(item.data)}</div>
          <div><strong>Atendente</strong>${item.atendente}</div>
          <div><strong>Cliente</strong>${item.cliente}</div>
          <div><strong>Serviço</strong>${item.servico}</div>
          <div><strong>Local</strong>${item.cidade} / ${item.estado}</div>
          <div><strong>Valor</strong>${formatCurrency(item.valor)}</div>
          <div><strong>Status</strong><span class="badge ${badgeClass}">${item.status}</span></div>
        </div>
        <div style="display: flex; gap: 0.5rem; margin-top: 1rem;">
          <button class="btn" style="background-color: #2b2a52; color: #fff; flex: 1;" onclick="toggleStatus('${item.id}', '${item.status}')">
            🔄 ${isPago ? 'Marcar Não Pago' : 'Marcar Pago'}
          </button>
          <button class="btn btn-danger" style="flex: 1;" onclick="deleteAtendimento('${item.id}')">
            🗑️ Excluir
          </button>
        </div>
      `;
      listContainer.appendChild(card);
    });
  };

  const applyFilters = () => {
    const qCliente = fCliente.value.toLowerCase();
    const qAtendente = fAtendente.value.toLowerCase();
    const qData = fData.value;

    const filtered = allData.filter(item => {
      const matchCliente = item.cliente.toLowerCase().includes(qCliente);
      const matchAtendente = item.atendente.toLowerCase().includes(qAtendente);
      const matchData = qData ? item.data === qData : true;
      const matchStatus = currentStatusFilter === 'Todos' ? true : item.status === currentStatusFilter;

      return matchCliente && matchAtendente && matchData && matchStatus;
    });

    updateDashboard(filtered);
    renderList(filtered);
  };

  // Event Listeners for Filters
  fCliente.addEventListener('input', applyFilters);
  fAtendente.addEventListener('input', applyFilters);
  fData.addEventListener('input', applyFilters);

  pills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      pills.forEach(p => p.classList.remove('active'));
      e.target.classList.add('active');
      currentStatusFilter = e.target.getAttribute('data-status');
      applyFilters();
    });
  });

  // Global Delete Function
  window.deleteAtendimento = async (id) => {
    if (confirm('Tem certeza que deseja excluir este atendimento?')) {
      try {
        const response = await fetch(`${API_URL}/${id}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          showToast('Atendimento excluído!');
          initControle(); // Reload
        } else {
          throw new Error('Erro ao excluir');
        }
      } catch (error) {
        console.error(error);
        showToast('Erro ao excluir atendimento.', true);
      }
    }
  };

  // Global Toggle Status Function
  window.toggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'Pago' ? 'Não Pago' : 'Pago';
    try {
      const response = await fetch(`${API_URL}/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (response.ok) {
        showToast(`Status alterado para ${newStatus}!`);
        initControle(); // Reload
      } else {
        throw new Error('Erro ao atualizar status');
      }
    } catch (error) {
      console.error(error);
      showToast('Erro ao atualizar status.', true);
    }
  };

  // Init
  initControle();
}

// --- LOGIC FOR ATENDENTES.HTML ---
const cadastroAtendenteForm = document.getElementById('cadastroAtendenteForm');
const atendentesListContainer = document.getElementById('atendentes-list');

if (cadastroAtendenteForm || atendentesListContainer) {
  const initAtendentes = async () => {
    try {
      const res = await fetch(API_ATENDENTES_URL);
      const atendentes = await res.json();
      renderAtendentesList(atendentes);
    } catch (error) {
      console.error('Erro ao carregar atendentes:', error);
    }
  };

  const renderAtendentesList = (atendentes) => {
    if (!atendentesListContainer) return;
    atendentesListContainer.innerHTML = '';
    
    if (atendentes.length === 0) {
      atendentesListContainer.innerHTML = '<div class="empty-state">Nenhum atendente cadastrado.</div>';
      return;
    }

    atendentes.forEach(item => {
      const card = document.createElement('div');
      card.className = 'card list-item interactive';
      
      card.innerHTML = `
        <div class="list-item-details">
          <div><strong>Nome</strong>${item.nome}</div>
        </div>
        <button class="btn btn-danger" onclick="deleteAtendente('${item.id}')">
          🗑️ Excluir
        </button>
      `;
      atendentesListContainer.appendChild(card);
    });
  };

  if (cadastroAtendenteForm) {
    cadastroAtendenteForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nomeInput = document.getElementById('nomeAtendente');
      const nome = nomeInput.value.trim();
      
      if (!nome) return;

      try {
        const response = await fetch(API_ATENDENTES_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome })
        });

        if (response.ok) {
          showToast('Atendente salvo com sucesso!');
          cadastroAtendenteForm.reset();
          initAtendentes();
        } else {
          throw new Error('Erro ao salvar');
        }
      } catch (error) {
        console.error(error);
        showToast('Erro ao salvar o atendente.', true);
      }
    });
  }

  window.deleteAtendente = async (id) => {
    if (confirm('Tem certeza que deseja excluir este atendente?')) {
      try {
        const response = await fetch(`${API_ATENDENTES_URL}/${id}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          showToast('Atendente excluído!');
          initAtendentes(); // Reload
        } else {
          throw new Error('Erro ao excluir');
        }
      } catch (error) {
        console.error(error);
        showToast('Erro ao excluir atendente.', true);
      }
    }
  };

  initAtendentes();
}
