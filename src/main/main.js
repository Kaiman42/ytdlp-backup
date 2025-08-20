const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const { spawn } = require('child_process');
const Store = require('electron-store');

const store = new Store.default();
const fs = require('fs');
const { execFile } = require('child_process');

// Helper para higienizar nomes de pastas
function sanitizeFilename(name) {
  return name.replace(/[<>:"/\\|?*]/g, '_');
}

// Helper para rodar um comando e obter sua saída
function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    // Timeout para evitar que o app trave se o yt-dlp não responder
    execFile(command, args, { timeout: 15000 }, (error, stdout, stderr) => {
      if (error) {
        return reject(error);
      }
      resolve(stdout);
    });
  });
}

let mainWindow;

function createWindow() {
  const { screen } = require('electron');
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  
  // Configuração para posicionar na metade direita da tela
  const windowWidth = Math.floor(width / 2); // Metade da largura da tela
  const windowHeight = height; // Altura completa
  const windowX = Math.floor(width / 2); // Posição X na metade direita
  const windowY = 0; // Posição Y no topo
  
  mainWindow = new BrowserWindow({
    title: 'Musiks',
    width: windowWidth,
    height: windowHeight,
    x: windowX,
    y: windowY,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    frame: false,
    transparent: true,
    titleBarStyle: 'hidden',
    backgroundColor: '#00000000',
    show: false, // Não mostrar até estar pronto
  });

  // Carrega o arquivo HTML da nossa interface
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  // Remove a barra de menu
  mainWindow.setMenu(null);

  // Abre o DevTools se estiver em modo de desenvolvimento
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  // Mostra a janela quando estiver pronta para evitar flash
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => (mainWindow = null));
}

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Lógica de download
ipcMain.on('download-video', async (event, { url, format, quality }) => {
  const sendError = (message) => {
    console.error(message);
    event.sender.send('download-error', { error: message });
  };

  try {
    // Etapa 1: Obter metadados para determinar o tipo de conteúdo (vídeo ou playlist)
    event.sender.send('download-status', { status: 'Analisando URL...' });
    // Usa --dump-single-json para obter um único JSON que descreve a URL.
    // Isso nos permite saber com certeza se é uma playlist ou um vídeo único.
    const metadataOutput = await runCommand('yt-dlp', ['-j', '--dump-single-json', '--ignore-errors', url]);
    const metadata = JSON.parse(metadataOutput);

    let outputPath;
    const musicDir = '/home/kaiman/Música';
    const videoDir = '/home/kaiman/Vídeos';
    const audioFormats = ['mp3', 'aac', 'ogg', 'opus', 'm4a', 'flac', 'wav'];

    // Etapa 2: Determinar o caminho de saída
    const isAudio = audioFormats.includes(format);
    const baseDir = isAudio ? musicDir : videoDir;

    if (metadata._type === 'playlist') {
      const artistName = metadata.uploader || metadata.channel || 'Artista Desconhecido';
      const sanitizedArtistName = sanitizeFilename(artistName);
      
      // Usa o template do yt-dlp para criar a pasta do artista dinamicamente
      outputPath = path.join(baseDir, '%(uploader)s', '%(title)s.%(ext)s');
      event.sender.send('download-status', { status: `Baixando playlist para a pasta '${sanitizedArtistName}'...` });
    } else {
      // Se não for playlist, usa o diretório de downloads padrão
      outputPath = path.join(baseDir, '%(title)s.%(ext)s');
    }
      let finalFilePath = ''; // Variável para guardar o caminho final

    // Etapa 3: Montar os argumentos e iniciar o download
    let args = [];

    if (format === 'mp3') {
      // Baixa apenas a melhor stream de áudio
      args.push('-f', 'bestaudio/best');
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', quality, '--embed-thumbnail', '--add-metadata');
    } else {
      // Baixa vídeo na qualidade especificada
      const formatString = `bestvideo[height<=?${quality}][ext=${format}]+bestaudio/best[ext=${format}]/best`;
      args.push('-f', formatString);
    }

    // Adiciona argumentos comuns e o caminho de saída dinâmico
    // O argumento '-o' (output) define o template do caminho de salvamento.
    args.push('--ignore-errors', '--progress', '--verbose', '--print-json', '-o', outputPath, url);

    console.log('Iniciando yt-dlp com os argumentos:', args);
    const ytDlpProcess = spawn('yt-dlp', args);

  ytDlpProcess.stdout.on('data', (data) => {
    const output = data.toString();

    // Processa cada linha individualmente
    output.split(/\r?\n/).forEach(line => {
      if (line.trim().startsWith('{')) {
        // A linha parece ser o nosso JSON de metadados
        try {
          const videoInfo = JSON.parse(line);
          finalFilePath = videoInfo._filename; // Captura o nome real do arquivo
          event.sender.send('download-metadata', { metadata: videoInfo });
        } catch (e) {
          // Ignora JSON inválido
        }
      } else {
        // Verifica se é uma linha de progresso de download
        const progressMatch = line.match(/\[download\]\s+([\d\.]+)%/);
        if (progressMatch) {
          const percent = progressMatch[1];
          event.sender.send('download-progress', { progress: `${percent}%` });
          return; // Sai para não processar outras lógicas na mesma linha
        }

        // Verifica se é uma linha de progresso de playlist
        const playlistMatch = line.match(/\[download\] Downloading video (\d+) of (\d+)/);
        if (playlistMatch) {
          const current = playlistMatch[1];
          const total = playlistMatch[2];
          event.sender.send('download-status', { status: `Baixando ${current} de ${total}...` });
        }
      }
    });

    console.log(`yt-dlp stdout: ${output}`);
  });

  ytDlpProcess.stderr.on('data', (data) => {
    console.error(`yt-dlp stderr: ${data}`);
    mainWindow.webContents.send('download-error', data.toString());
  });

  ytDlpProcess.on('close', (code) => {
    if (code === 0) {
      console.log('Download completed successfully.');
      mainWindow.webContents.send('download-complete', { path: finalFilePath || 'Download concluído.' });
    } else {
      sendError(`yt-dlp exited with code ${code}`);
    }
    console.log(`yt-dlp process exited with code ${code}`);
  });

  } catch (error) {
    sendError(`Falha ao processar a URL: ${error.message}`);
  }
});