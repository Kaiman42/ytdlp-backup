// src/main/preload.js
const { contextBridge, ipcRenderer } = require('electron');

// Expõe funcionalidades do Node.js de forma segura para a interface do usuário
contextBridge.exposeInMainWorld('electronAPI', {
  // Função para enviar mensagens da interface para o processo principal
  // Ex: 'download-video'
  send: (channel, data) => {
    const validChannels = ['download-video'];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  // Função para receber mensagens do processo principal na interface
  // Ex: 'download-progress', 'download-complete', 'download-error', 'download-status', 'download-metadata'
  on: (channel, callback) => {
    const validChannels = [
      'download-progress',
      'download-complete',
      'download-error',
      'download-status',
      'download-metadata'
    ];
    if (validChannels.includes(channel)) {
      // Cria um listener que repassa os argumentos para o callback de forma segura
      const newCallback = (event, ...args) => callback(...args);
      ipcRenderer.on(channel, newCallback);

      // Retorna uma função para remover o listener, para limpeza de memória
      return () => ipcRenderer.removeListener(channel, newCallback);
    }
  }
});