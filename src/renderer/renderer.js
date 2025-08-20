// Musiks - Modern YouTube Downloader Interface
document.addEventListener('DOMContentLoaded', () => {
  // --- Elementos da UI ---
  const urlInput = document.getElementById('url-input');
  const downloadBtn = document.getElementById('download-btn');
  const formatSelect = document.getElementById('format-select');
  const qualitySelect = document.getElementById('quality-select');
  const statusText = document.getElementById('status-text');
  const progressBar = document.getElementById('progress-bar');
  const progressPercentage = document.getElementById('progress-percentage');
  const progressContainer = document.getElementById('progress-container');
  const pasteBtn = document.getElementById('paste-btn');

  // Elementos do card de informações
  const videoInfoCard = document.getElementById('video-info-card');
  const thumbnail = document.getElementById('thumbnail');
  const videoTitle = document.getElementById('video-title');
  const videoDuration = document.getElementById('video-duration');
  const videoQuality = document.getElementById('video-quality');
  const videoFormat = document.getElementById('video-format');

  // Elementos de estado
  const errorContainer = document.getElementById('error-container');
  const errorText = document.getElementById('error-text');
  const successContainer = document.getElementById('success-container');
  const successText = document.getElementById('success-text');
  const retryBtn = document.getElementById('retry-btn');
  const newDownloadBtn = document.getElementById('new-download-btn');
  const openFolderBtn = document.getElementById('open-folder-btn');

  // Elementos do botão de download
  const btnContent = downloadBtn.querySelector('.btn-content');
  const btnLoading = downloadBtn.querySelector('.btn-loading');

  // --- Configurações de Qualidade ---
  const qualityOptions = {
    audio: [
        { value: '320', text: '320kbps (Melhor)' },
        { value: '256', text: '256kbps (Alta)' },
        { value: '192', text: '192kbps (Média)' },
        { value: '128', text: '128kbps (Baixa)' },
        { value: '64', text: '64kbps (Mínima)' },
    ],
    video: [
        { value: '2160p', text: '4K (2160p)' },
        { value: '1440p', text: '2K (1440p)' },
        { value: '1080p', text: 'Full HD (1080p)' },
        { value: '720p', text: 'HD (720p)' },
        { value: '480p', text: 'SD (480p)' },
        { value: '360p', text: 'Baixa (360p)' },
        { value: '240p', text: 'Muito Baixa (240p)' },
        { value: '144p', text: 'Mínima (144p)' },
    ],
  };

  // --- Funções Utilitárias ---
  let currentFormat = 'mp3';
  let currentQuality = 'best';

  function setupSelectors() {
    formatSelect.addEventListener('change', (e) => {
        currentFormat = e.target.value;
        updateQualityOptions();
    });

    qualitySelect.addEventListener('change', (e) => {
        currentQuality = e.target.value;
    });
  }

  function updateQualityOptions() {
    const isAudio = formatSelect.querySelector(`option[value="${currentFormat}"]`).parentElement.label === 'Áudio';
    const options = isAudio ? qualityOptions.audio : qualityOptions.video;

    qualitySelect.innerHTML = ''; // Limpar opções existentes

    options.forEach(option => {
        const optionElement = document.createElement('option');
        optionElement.value = option.value;
        optionElement.textContent = option.text;
        qualitySelect.appendChild(optionElement);
    });

    currentQuality = qualitySelect.value;

    if (videoFormat) {
        const formatIcon = isAudio ? 'fa-file-audio' : 'fa-file-video';
        const formatText = currentFormat.toUpperCase();
        videoFormat.innerHTML = `<i class="fas ${formatIcon}"></i><span>${formatText}</span>`;
    }
  }

  function resetUI() {
    // Esconder todos os containers
    hideAllContainers();
    
    // Resetar botão
    setButtonState('normal');
    
    // Resetar progresso
    progressBar.style.width = '0%';
    progressPercentage.textContent = '0%';
    statusText.textContent = 'Preparando download...';
    
    // Limpar erros
    errorText.textContent = '';
  }

  function hideAllContainers() {
    videoInfoCard.style.display = 'none';
    progressContainer.style.display = 'none';
    errorContainer.style.display = 'none';
    successContainer.style.display = 'none';
  }

  function setButtonState(state) {
    switch (state) {
      case 'loading':
        downloadBtn.disabled = true;
        btnContent.style.display = 'none';
        btnLoading.style.display = 'flex';
        break;
      case 'normal':
        downloadBtn.disabled = false;
        btnContent.style.display = 'flex';
        btnLoading.style.display = 'none';
        break;
    }
  }

  function showError(message) {
    hideAllContainers();
    errorContainer.style.display = 'flex';
    errorText.textContent = message;
    setButtonState('normal');
    
    // Adicionar animação de shake
    errorContainer.style.animation = 'none';
    setTimeout(() => {
      errorContainer.style.animation = 'slideInUp 0.5s ease-out';
    }, 10);
  }

  function showSuccess(message, filePath = '') {
    hideAllContainers();
    successContainer.style.display = 'flex';
    successText.textContent = message;
    
    // Adicionar animação de sucesso
    successContainer.style.animation = 'none';
    setTimeout(() => {
      successContainer.style.animation = 'slideInUp 0.5s ease-out';
    }, 10);
  }

  function formatDuration(seconds) {
    if (!seconds || seconds === 0) return '00:00';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  function detectURLType(url) {
    if (url.includes('playlist') || url.includes('list=')) {
      return 'playlist';
    }
    return 'video';
  }

  // --- Funcionalidade de Colar ---
  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text && (text.includes('youtube.com') || text.includes('youtu.be'))) {
        urlInput.value = text;
        urlInput.focus();
        
        // Adicionar feedback visual
        pasteBtn.style.color = 'var(--success-color)';
        setTimeout(() => {
          pasteBtn.style.color = '';
        }, 1000);
      }
    } catch (err) {
      console.log('Não foi possível acessar a área de transferência:', err);
    }
  }

  // --- Event Listeners ---
  pasteBtn.addEventListener('click', pasteFromClipboard);

  // Auto-detectar URLs na área de transferência
  urlInput.addEventListener('focus', async () => {
    if (!urlInput.value) {
      await pasteFromClipboard();
    }
  });

  // Validação em tempo real da URL
  urlInput.addEventListener('input', (e) => {
    const url = e.target.value.trim();
    const isValid = url && (url.includes('youtube.com') || url.includes('youtu.be'));
    
    if (url && !isValid) {
      urlInput.style.borderColor = 'var(--error-color)';
    } else {
      urlInput.style.borderColor = '';
    }
  });

  // Botão de retry
  retryBtn.addEventListener('click', () => {
    const url = urlInput.value.trim();
    if (url) {
      startDownload();
    }
  });

  // Botão de novo download
  newDownloadBtn.addEventListener('click', () => {
    urlInput.value = '';
    urlInput.focus();
    resetUI();
  });

  // Botão de abrir pasta (placeholder)
  openFolderBtn.addEventListener('click', () => {
    // Esta funcionalidade seria implementada via IPC
    console.log('Abrir pasta de downloads');
  });

  // --- Lógica Principal de Download ---
  function startDownload() {
    const url = urlInput.value.trim();
    if (!url) {
      showError('Por favor, insira uma URL válida do YouTube.');
      return;
    }

    if (!url.includes('youtube.com') && !url.includes('youtu.be')) {
      showError('Por favor, insira uma URL válida do YouTube.');
      return;
    }

    // Resetar UI e iniciar
    resetUI();
    setButtonState('loading');
    statusText.textContent = 'Analisando URL...';

    // Enviar dados para o processo principal
    const format = currentFormat;
    const quality = currentQuality;
    
    console.log('Iniciando download:', { url, format, quality });
    window.electronAPI.send('download-video', { url, format, quality });
  }

  downloadBtn.addEventListener('click', startDownload);

  // Permitir Enter para iniciar download
  urlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      startDownload();
    }
  });

  // --- Listeners do Processo Principal ---

  // Listener para status geral
  window.electronAPI.on('download-status', ({ status }) => {
    statusText.textContent = status;
    if (!progressContainer.style.display || progressContainer.style.display === 'none') {
      progressContainer.style.display = 'block';
    }
  });

  // Listener para os metadados do vídeo
  window.electronAPI.on('download-metadata', ({ metadata }) => {
    console.log('Metadados recebidos:', metadata);
    
    const duration = formatDuration(metadata.duration);
    const qualityText = qualitySelect.options[qualitySelect.selectedIndex].text;
    const formatText = currentFormat.toUpperCase();

    // Atualizar thumbnail
    if (metadata.thumbnail) {
      thumbnail.src = metadata.thumbnail;
      thumbnail.onerror = () => {
        thumbnail.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTYwIiBoZWlnaHQ9IjkwIiB2aWV3Qm94PSIwIDAgMTYwIDkwIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cmVjdCB3aWR0aD0iMTYwIiBoZWlnaHQ9IjkwIiBmaWxsPSIjMkEyQTJBIi8+CjxwYXRoIGQ9Ik04MCA0NUw5NSA1NEw2NSA1NEw4MCA0NVoiIGZpbGw9IiM2NjZCNjYiLz4KPC9zdmc+';
      };
    }

    // Atualizar informações
    videoTitle.textContent = metadata.title || 'Título não disponível';
    videoDuration.querySelector('span').textContent = duration;
    videoQuality.querySelector('span').textContent = qualityText.replace(/[🎵🎬📺🎥📹📱📞]/g, '').trim();
    videoFormat.querySelector('span').textContent = formatText;

    // Mostrar card de informações
    videoInfoCard.style.display = 'flex';
    progressContainer.style.display = 'block';
    statusText.textContent = 'Preparando download...';
  });

  // Listener para o progresso
  window.electronAPI.on('download-progress', ({ progress }) => {
    const progressValue = progress.replace('%', '');
    const progressNum = parseFloat(progressValue);
    
    if (!isNaN(progressNum)) {
      progressBar.style.width = `${progressNum}%`;
      progressPercentage.textContent = `${Math.round(progressNum)}%`;
      statusText.textContent = `Baixando... ${Math.round(progressNum)}%`;
    }
  });

  // Listener para erros
  window.electronAPI.on('download-error', ({ error }) => {
    console.error('Erro no download:', error);
    showError(`Erro: ${error}`);
  });

  // Listener para conclusão
  window.electronAPI.on('download-complete', ({ path }) => {
    console.log('Download concluído:', path);
    showSuccess('Download concluído com sucesso!', path);
    
    // Limpar URL após sucesso
    setTimeout(() => {
      urlInput.value = '';
    }, 2000);
  });

  // --- Inicialização ---
  setupSelectors();
  updateQualityOptions();
  
  // Focar no input ao carregar
  setTimeout(() => {
    urlInput.focus();
  }, 500);

  // Adicionar efeito de partículas (opcional)
  function createParticles() {
    const particlesContainer = document.getElementById('particles-bg');
    if (!particlesContainer) return;

    for (let i = 0; i < 50; i++) {
      const particle = document.createElement('div');
      particle.style.position = 'absolute';
      particle.style.width = '2px';
      particle.style.height = '2px';
      particle.style.background = 'rgba(102, 126, 234, 0.3)';
      particle.style.borderRadius = '50%';
      particle.style.left = Math.random() * 100 + '%';
      particle.style.top = Math.random() * 100 + '%';
      particle.style.animation = `float ${3 + Math.random() * 4}s ease-in-out infinite`;
      particle.style.animationDelay = Math.random() * 2 + 's';
      
      particlesContainer.appendChild(particle);
    }
  }

  // Criar partículas após um delay
  setTimeout(createParticles, 1000);

  console.log('Musiks interface carregada com sucesso!');
});

// Adicionar animação de float para partículas
const style = document.createElement('style');
style.textContent = `
  @keyframes float {
    0%, 100% { 
      transform: translateY(0px) rotate(0deg); 
      opacity: 0.3;
    }
    50% { 
      transform: translateY(-20px) rotate(180deg); 
      opacity: 0.8;
    }
  }
`;
document.head.appendChild(style);