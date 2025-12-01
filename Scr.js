// ==UserScript==
// @name         Media Download PRO Tool v8.0 - Otimizado
// @namespace    http://tampermonkey.net/
// @version      8.1
// @description  Downloader de mídia otimizado: imagens e vídeos com ZIP sequencial, scanner eficiente.
// @author       Programmer Expert
// @match        *://*/*
// @grant        GM_download
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @connect      *
// @require      https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js
// @require      https://cdnjs.cloudflare.com/ajax/libs/FileSaver.js/2.0.5/FileSaver.min.js
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    // Estado global com persistência
    const state = {
        captured: new Set(),
        selected: new Set(),
        scanning: false
    };

    // Configurações
    const CONFIG = {
        scanInterval: 1000,
        downloadDelay: 500,
        maxRetries: 3,
        gridColumns: 5
    };

    // Ícones SVG otimizados e atualizados
    const ICONS = {
        download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        zip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l-1.71-1.71"/></svg>',
        back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
        check: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>',
        loading: '<svg class="loading-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>',
        // Play Icon atualizado para design moderno
        play: '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.5"><circle cx="12" cy="12" r="10" fill="rgba(0,0,0,0.4)" stroke="rgba(255,255,255,0.6)"/><polygon points="10 8 16 12 10 16 10 8" fill="white" stroke="none"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        selectAll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><polyline points="7 12 10 15 17 8"/></svg>',
        deselect: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>'
    };

    // CSS completo e otimizado
    GM_addStyle(`
        @keyframes spin { 100% { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }
        
        #zoid-root { position: relative; z-index: 2147483647; pointer-events: none; }
        #zoid-root * { box-sizing: border-box; }
        
        #zoid-fab { 
            position: fixed; bottom: 24px; right: 24px; width: 56px; height: 56px; 
            background: linear-gradient(135deg, #1e293b 0%, #334155 100%); 
            border: 2px solid #3b82f6; border-radius: 50%; display: flex; 
            align-items: center; justify-content: center; color: white; 
            cursor: pointer; box-shadow: 0 6px 20px rgba(0,0,0,0.4); 
            pointer-events: auto; transition: all 0.3s ease; 
            animation: fadeIn 0.5s ease-out; 
            z-index: 2147483646;
        }
        #zoid-fab:hover { transform: scale(1.1); box-shadow: 0 8px 25px rgba(59,130,246,0.5); }
        #zoid-fab svg { width: 24px; height: 24px; }
        
        #zoid-modal { 
            position: fixed; inset: 0; background: rgba(15,23,42,0.98); 
            display: none; flex-direction: column; pointer-events: none; 
            backdrop-filter: blur(10px); 
        }
        #zoid-modal.active { display: flex; pointer-events: auto; animation: fadeIn 0.3s ease; }
        
        .z-header { 
            padding: 16px 20px; background: rgba(30,41,59,0.95); 
            display: flex; align-items: center; justify-content: space-between; 
            border-bottom: 1px solid #334155; backdrop-filter: blur(5px); 
            position: sticky; top: 0; z-index: 10;
        }
        .z-title { text-align: center; flex: 1; margin: 0 20px; }
        .z-title h1 { margin: 0; color: white; font-size: 20px; font-weight: 600; }
        .z-title p { margin: 4px 0 0; color: #94a3b8; font-size: 14px; }
        
        .z-btn { 
            background: rgba(59,130,246,0.2); border: none; color: white; 
            cursor: pointer; padding: 10px; border-radius: 8px; font-size: 20px; 
            transition: background 0.2s; min-width: 44px; min-height: 44px; 
            display: flex; align-items: center; justify-content: center; 
        }
        .z-btn:hover { background: rgba(59,130,246,0.4); }
        
        .z-grid { 
            flex: 1; overflow-y: auto; padding: 16px; 
            display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); 
            gap: 12px; align-content: start; 
        }
        .z-card-wrap { display: flex; flex-direction: column; animation: fadeIn 0.5s ease; }
        
        .z-card { 
            aspect-ratio: 1/1; border-radius: 12px; overflow: hidden; 
            background: #000; position: relative; border: 3px solid transparent; 
            cursor: pointer; transition: all 0.3s ease; 
        }
        .z-card:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(0,0,0,0.4); }
        .z-card.selected { border-color: #3b82f6; }
        
        /* CORREÇÃO THUMBNAILS: Força o preenchimento absoluto */
        .z-card img, .z-card video { 
            position: absolute; top: 0; left: 0;
            width: 100%; height: 100%; object-fit: cover; 
            transition: transform 0.3s ease; 
        }
        .z-card:hover img, .z-card:hover video { transform: scale(1.05); }
        
        /* CORREÇÃO PLAY ICON: Centralizado e Proporcional */
        .z-video-overlay { 
            position: absolute; inset: 0; display: flex; 
            align-items: center; justify-content: center; 
            background: rgba(0,0,0,0.1); pointer-events: none; 
        }
        
        .z-play-icon {
            width: 48px; 
            height: 48px;
            filter: drop-shadow(0 4px 6px rgba(0,0,0,0.5));
            opacity: 0.9;
            transition: transform 0.2s ease;
        }
        
        .z-card:hover .z-play-icon {
            transform: scale(1.1);
            opacity: 1;
        }
        
        .z-check-overlay { 
            position: absolute; inset: 0; display: flex; 
            align-items: center; justify-content: center; 
            background: rgba(59,130,246,0.9); opacity: 0; 
            transition: opacity 0.2s; pointer-events: none; 
            z-index: 5;
        }
        .z-card.selected .z-check-overlay { opacity: 1; }
        .z-check-icon { 
            background: #3b82f6; border-radius: 50%; width: 32px; height: 32px; 
            padding: 6px; display: flex; align-items: center; justify-content: center; 
            box-shadow: 0 4px 12px rgba(0,0,0,0.3); 
        }
        
        .z-filename { 
            font-size: 12px; text-align: center; padding: 8px 4px; 
            color: #cbd5e1; white-space: nowrap; overflow: hidden; 
            text-overflow: ellipsis; background: rgba(30,41,59,0.7); 
            border-radius: 0 0 8px 8px; margin-top: -4px; 
        }
        .z-badge { 
            position: absolute; top: 8px; right: 8px; background: rgba(0,0,0,0.8); 
            color: white; padding: 4px 8px; border-radius: 6px; font-size: 10px; 
            font-weight: bold; backdrop-filter: blur(4px); z-index: 2;
        }
        
        /* ===== RODAPÉ COMPLETAMENTE REFATORADO ===== */
        .z-footer { 
            background: rgba(30,41,59,0.98); 
            border-top: 1px solid rgba(59,130,246,0.3); 
            backdrop-filter: blur(10px); 
            padding: 12px 16px;
            position: sticky;
            bottom: 0;
            z-index: 10;
            display: flex;
            flex-direction: column;
            gap: 12px;
            box-shadow: 0 -4px 20px rgba(0,0,0,0.3);
            animation: slideUp 0.3s ease-out;
        }
        
        .z-footer-main {
            display: flex;
            gap: 8px;
            width: 100%;
        }
        
        .z-footer-secondary {
            display: flex;
            gap: 8px;
            width: 100%;
            justify-content: space-between;
        }
        
        .z-hidden { display: none !important; }
        
        /* Botões principais - Design moderno e compacto */
        .z-action-btn { 
            flex: 1;
            padding: 12px 16px;
            border-radius: 10px;
            border: none;
            color: white;
            font-weight: 600;
            cursor: pointer;
            font-size: 14px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            transition: all 0.2s ease;
            min-height: 44px;
            position: relative;
            overflow: hidden;
            white-space: nowrap;
        }
        
        .z-action-btn::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
            transition: left 0.5s;
        }
        
        .z-action-btn:hover::before {
            left: 100%;
        }
        
        .z-action-btn:hover { 
            transform: translateY(-1px); 
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        }
        
        .z-action-btn:active { 
            transform: translateY(0); 
        }
        
        .z-action-btn:disabled { 
            opacity: 0.6; 
            cursor: not-allowed; 
            transform: none !important; 
        }
        
        .z-action-btn svg {
            width: 18px;
            height: 18px;
            flex-shrink: 0;
        }
        
        .z-action-btn .btn-text {
            flex: 1;
            text-align: center;
            font-size: 13px;
            font-weight: 500;
            letter-spacing: 0.3px;
        }
        
        .z-action-btn .btn-count {
            background: rgba(255,255,255,0.2);
            border-radius: 12px;
            padding: 2px 8px;
            font-size: 11px;
            font-weight: 600;
            min-width: 24px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            margin-left: auto;
        }
        
        /* Estilos específicos dos botões */
        .btn-save { 
            background: linear-gradient(135deg, #334155 0%, #475569 100%);
            border: 1px solid rgba(255,255,255,0.1);
        }
        
        .btn-save:hover { 
            background: linear-gradient(135deg, #475569 0%, #64748b 100%);
            box-shadow: 0 4px 15px rgba(51,65,85,0.4);
        }
        
        .btn-zip { 
            background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
            border: 1px solid rgba(59,130,246,0.3);
        }
        
        .btn-zip:hover { 
            background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
            box-shadow: 0 4px 15px rgba(59,130,246,0.4);
        }
        
        .btn-select { 
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
            border: 1px solid rgba(16,185,129,0.3);
        }
        
        .btn-deselect { 
            background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
            border: 1px solid rgba(239,68,68,0.3);
        }
        
        .btn-clear { 
            background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%);
            border: 1px solid rgba(107,114,128,0.3);
        }
        
        /* Botões secundários - mais compactos */
        .z-secondary-btn {
            padding: 8px 12px;
            border-radius: 8px;
            border: 1px solid rgba(255,255,255,0.1);
            background: rgba(59,130,246,0.15);
            color: white;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 6px;
            transition: all 0.2s ease;
            min-height: 36px;
            flex: 1;
            justify-content: center;
        }
        
        .z-secondary-btn:hover {
            background: rgba(59,130,246,0.25);
            transform: translateY(-1px);
        }
        
        .z-secondary-btn svg {
            width: 14px;
            height: 14px;
        }
        
        .loading-spin { animation: spin 1s linear infinite; }
        
        .z-empty-state { 
            grid-column: 1 / -1; display: flex; flex-direction: column; 
            align-items: center; justify-content: center; padding: 60px 20px; 
            color: #94a3b8; text-align: center; 
        }
        .z-empty-state svg { width: 64px; height: 64px; margin-bottom: 20px; opacity: 0.5; }
        .z-empty-state h3 { margin: 0 0 10px; font-size: 18px; color: #cbd5e1; }
        .z-empty-state p { margin: 0; font-size: 14px; max-width: 300px; }
        
        .z-progress { 
            position: fixed; top: 0; left: 0; right: 0; height: 4px; 
            background: linear-gradient(90deg, #3b82f6 0%, #10b981 100%); 
            transform-origin: 0 50%; transform: scaleX(0); transition: transform 0.3s ease; 
            z-index: 2147483648; 
        }
        
        .z-toast { 
            position: fixed; bottom: 100px; left: 50%; transform: translateX(-50%) translateY(20px); 
            background: rgba(30,41,59,0.95); color: white; padding: 12px 24px; 
            border-radius: 10px; border-left: 4px solid #3b82f6; 
            box-shadow: 0 8px 30px rgba(0,0,0,0.3); opacity: 0; 
            transition: all 0.3s ease; pointer-events: none; backdrop-filter: blur(10px); 
            z-index: 2147483648; max-width: 400px; text-align: center; 
        }
        .z-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
        
        /* ===== DESIGN RESPONSIVO - MOBILE FIRST ===== */
        @media (max-width: 768px) {
            .z-grid { 
                grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); 
                gap: 10px; 
                padding: 12px 10px; 
            }
            
            .z-header { 
                padding: 12px 14px; 
            }
            
            .z-title h1 { font-size: 18px; }
            .z-title p { font-size: 13px; }
            
            .z-footer { 
                padding: 10px 12px;
                gap: 10px;
            }
            
            .z-footer-main {
                flex-direction: row;
                gap: 6px;
            }
            
            .z-footer-secondary {
                flex-direction: row;
                gap: 6px;
            }
            
            .z-action-btn { 
                padding: 10px 12px;
                min-height: 42px;
                font-size: 13px;
                gap: 6px;
            }
            
            .z-action-btn svg { width: 16px; height: 16px; }
            .z-action-btn .btn-text { font-size: 12px; }
            .z-action-btn .btn-count { font-size: 10px; padding: 1px 6px; min-width: 20px; }
            
            .z-secondary-btn {
                padding: 6px 10px;
                min-height: 34px;
                font-size: 11px;
                gap: 4px;
            }
            .z-secondary-btn svg { width: 12px; height: 12px; }
            
            .z-filename { font-size: 11px; padding: 6px 3px; }
            .z-card { border-width: 2px; }
            .z-badge { top: 6px; right: 6px; padding: 3px 6px; font-size: 9px; }
        }
        
        @media (max-width: 480px) {
            .z-grid { grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 8px; padding: 10px 8px; }
            .z-header { padding: 10px 12px; }
            .z-title h1 { font-size: 16px; }
            .z-title p { font-size: 12px; }
            .z-footer { padding: 8px 10px; gap: 8px; }
            .z-action-btn { flex: 1 1 calc(50% - 3px); min-width: 0; padding: 8px 10px; min-height: 40px; }
            .z-action-btn .btn-text { font-size: 11px; }
            .z-secondary-btn { padding: 5px 8px; min-height: 32px; font-size: 10px; }
            
            @media (max-width: 360px) {
                .z-action-btn .btn-text { display: none; }
                .z-action-btn { justify-content: center; padding: 10px; }
                .z-action-btn .btn-count { position: absolute; top: -5px; right: -5px; background: #ef4444; color: white; border-radius: 50%; width: 18px; height: 18px; font-size: 9px; padding: 0; display: flex; align-items: center; justify-content: center; }
                .z-secondary-btn .btn-text { display: none; }
                .z-secondary-btn { padding: 8px; justify-content: center; }
            }
        }
        
        @media (min-width: 769px) {
            .z-footer { padding: 14px 20px; }
            .z-footer-main { gap: 10px; }
            .z-action-btn { padding: 12px 20px; }
        }
        
        @media (min-width: 1024px) {
            .z-grid { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 16px; padding: 20px; }
            .z-footer { padding: 16px 24px; }
            .z-action-btn { font-size: 15px; padding: 14px 24px; }
        }
    `);

    // Utilitários otimizados
    class MediaUtils {
        static getFilename(url) {
            try {
                const path = new URL(url).pathname;
                const baseName = path.substring(path.lastIndexOf('/') + 1) || 'file';
                const decoded = decodeURIComponent(baseName);
                return decoded.length > 50 ? decoded.substring(0, 47) + '...' : decoded;
            } catch {
                const timestamp = Date.now();
                return `media_${timestamp}.dat`;
            }
        }

        static getExtension(url) {
            const match = url.match(/\.([a-z0-9]+)(?:[?#]|$)/i);
            return match ? match[1].toUpperCase().slice(0, 4) : 'FILE';
        }

        static isMedia(url) {
            return /\.(jpe?g|png|gif|webp|svg|avif|bmp|ico|tiff?|mp4|webm|mov|m4v|ogg|avi|mkv|ts|flv|wmv|3gp|m3u8)($|\?)/i.test(url);
        }

        static isVideo(url) {
            return /\.(mp4|webm|mov|m4v|ogg|avi|mkv|ts|flv|wmv|3gp|m3u8)($|\?)/i.test(url);
        }

        static getRequestHeaders(url) {
            return {
                'Referer': location.href,
                'Origin': location.origin,
                'User-Agent': navigator.userAgent,
                'Accept': '*/*',
                'Accept-Ranges': 'bytes'
            };
        }
    }

    // Sistema de notificação
    class NotificationSystem {
        static show(message, duration = 3000) {
            const toast = document.createElement('div');
            toast.className = 'z-toast';
            toast.textContent = message;
            document.body.appendChild(toast);
            
            requestAnimationFrame(() => toast.classList.add('show'));
            
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300);
            }, duration);
        }

        static showProgress(progress) {
            let progressBar = document.querySelector('.z-progress');
            if (!progressBar) {
                progressBar = document.createElement('div');
                progressBar.className = 'z-progress';
                document.body.appendChild(progressBar);
            }
            progressBar.style.transform = `scaleX(${progress})`;
            
            if (progress === 1) {
                setTimeout(() => progressBar.remove(), 300);
            }
        }
    }

    // Gerenciador de downloads
    class DownloadManager {
        static async fetchBlob(url, retries = CONFIG.maxRetries) {
            for (let attempt = 0; attempt < retries; attempt++) {
                try {
                    return await new Promise((resolve, reject) => {
                        const timeout = setTimeout(() => reject(new Error('Timeout')), 30000);
                        
                        GM_xmlhttpRequest({
                            method: 'GET',
                            url,
                            responseType: 'blob',
                            headers: MediaUtils.getRequestHeaders(url),
                            onload: (response) => {
                                clearTimeout(timeout);
                                if (response.status >= 200 && response.status < 300) {
                                    resolve(response.response);
                                } else {
                                    reject(new Error(`HTTP ${response.status}`));
                                }
                            },
                            onerror: () => {
                                clearTimeout(timeout);
                                reject(new Error('Network error'));
                            },
                            ontimeout: () => {
                                clearTimeout(timeout);
                                reject(new Error('Timeout'));
                            }
                        });
                    });
                } catch (error) {
                    if (attempt === retries - 1) throw error;
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }

        static async downloadIndividual(urls) {
            if (!urls || urls.size === 0) {
                NotificationSystem.show('Nenhum arquivo selecionado para download');
                return;
            }

            const btn = document.getElementById('btn-save');
            const originalHTML = btn.innerHTML;
            const total = urls.size;
            let completed = 0;

            btn.innerHTML = `${ICONS.loading} <span class="btn-text">Preparando...</span>`;
            btn.disabled = true;

            for (const url of urls) {
                try {
                    const filename = MediaUtils.getFilename(url);
                    
                    if (typeof GM_download !== 'undefined') {
                        GM_download({
                            url: url,
                            name: filename,
                            saveAs: false,
                            onload: () => {
                                completed++;
                                const progress = completed / total;
                                NotificationSystem.showProgress(progress);
                                btn.innerHTML = `${ICONS.loading} <span class="btn-text">${completed}/${total}</span>`;
                            }
                        });
                    } else {
                        const blob = await this.fetchBlob(url);
                        saveAs(blob, filename);
                        completed++;
                    }
                    
                    await new Promise(resolve => setTimeout(resolve, CONFIG.downloadDelay));
                    
                } catch (error) {
                    console.error('Falha no download:', url, error);
                    NotificationSystem.show(`Erro ao baixar: ${MediaUtils.getFilename(url)}`);
                }
            }

            btn.innerHTML = originalHTML;
            btn.disabled = false;
            NotificationSystem.show(`Download concluído: ${completed}/${total} arquivos`);
        }

        static async downloadAsZip(urls) {
            if (!urls || urls.size === 0) {
                NotificationSystem.show('Nenhum arquivo selecionado para ZIP');
                return;
            }

            if (Array.from(urls).some(MediaUtils.isVideo)) {
                if (!confirm('AVISO: O arquivo ZIP contém vídeos. Isso pode gerar um arquivo grande e demorar para processar. Continuar?')) {
                    return;
                }
            }

            const btn = document.getElementById('btn-zip');
            const originalHTML = btn.innerHTML;
            const total = urls.size;
            let completed = 0;

            btn.innerHTML = `${ICONS.loading} <span class="btn-text">Criando ZIP...</span>`;
            btn.disabled = true;

            try {
                const zip = new JSZip();
                const folderName = `Media_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`;
                const folder = zip.folder(folderName);

                for (const url of urls) {
                    try {
                        const blob = await this.fetchBlob(url);
                        const filename = MediaUtils.getFilename(url);
                        folder.file(filename, blob);
                        
                        completed++;
                        const progress = completed / total;
                        NotificationSystem.showProgress(progress);
                        btn.innerHTML = `${ICONS.loading} <span class="btn-text">${completed}/${total}</span>`;
                        
                        await new Promise(resolve => setTimeout(resolve, 300));
                    } catch (error) {
                        console.error('Erro ao processar arquivo:', url, error);
                    }
                }

                const zipBlob = await zip.generateAsync({
                    type: 'blob',
                    compression: 'DEFLATE',
                    compressionOptions: { level: 6 }
                });

                saveAs(zipBlob, `${folderName}.zip`);
                NotificationSystem.show(`ZIP criado com ${completed}/${total} arquivos`);

            } catch (error) {
                console.error('Erro ao criar ZIP:', error);
                NotificationSystem.show('Erro ao criar arquivo ZIP');
            } finally {
                btn.innerHTML = originalHTML;
                btn.disabled = false;
            }
        }
    }

    // Scanner de mídia otimizado
    class MediaScanner {
        constructor() {
            this.scanQueue = new Set();
            this.isScanning = false;
            this.scanInterval = null;
        }

        start() {
            if (this.scanInterval) return;
            
            this.performScan();
            
            this.scanInterval = setInterval(() => {
                if (!state.scanning) {
                    this.performScan();
                }
            }, CONFIG.scanInterval);
            
            this.setupObserver();
        }

        stop() {
            if (this.scanInterval) {
                clearInterval(this.scanInterval);
                this.scanInterval = null;
            }
        }

        setupObserver() {
            const observer = new MutationObserver((mutations) => {
                if (state.scanning) return;
                
                let shouldScan = false;
                for (const mutation of mutations) {
                    if (mutation.addedNodes.length > 0) {
                        shouldScan = true;
                        break;
                    }
                }
                
                if (shouldScan) {
                    this.queueScan();
                }
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['src', 'data-src', 'style']
            });
        }

        queueScan() {
            if (!this.isScanning) {
                this.isScanning = true;
                setTimeout(() => {
                    this.performScan();
                    this.isScanning = false;
                }, 500);
            }
        }

        performScan() {
            state.scanning = true;
            
            try {
                const mediaElements = document.querySelectorAll(`
                    img[src],
                    video[src],
                    source[src],
                    img[data-src],
                    video[data-src],
                    source[data-src],
                    [style*="background-image"],
                    [data-bg],
                    [data-srcset],
                    [data-media]
                `);

                let newMediaFound = false;

                mediaElements.forEach(element => {
                    const sources = this.extractMediaSources(element);
                    sources.forEach(url => {
                        if (MediaUtils.isMedia(url) && !state.captured.has(url)) {
                            state.captured.add(url);
                            this.addMediaToGrid(url);
                            newMediaFound = true;
                        }
                    });
                });

                if (newMediaFound) {
                    this.updateUI();
                }

            } catch (error) {
                console.error('Erro no scan:', error);
            } finally {
                state.scanning = false;
            }
        }

        extractMediaSources(element) {
            const sources = new Set();
            
            if (element.src) sources.add(element.src);
            if (element.dataset.src) sources.add(element.dataset.src);
            
            if (element.srcset) {
                element.srcset.split(',').forEach(src => {
                    const url = src.trim().split(' ')[0];
                    if (url) sources.add(url);
                });
            }
            
            if (element.dataset.srcset) {
                element.dataset.srcset.split(',').forEach(src => {
                    const url = src.trim().split(' ')[0];
                    if (url) sources.add(url);
                });
            }
            
            if (element.style && element.style.backgroundImage) {
                const match = element.style.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
                if (match) sources.add(match[1]);
            }
            
            if (element.dataset.bg) {
                sources.add(element.dataset.bg);
            }
            
            if (element.poster) {
                sources.add(element.poster);
            }
            
            return Array.from(sources);
        }

        addMediaToGrid(url) {
            const grid = document.getElementById('z-grid');
            if (!grid) return;

            const emptyState = grid.querySelector('.z-empty-state');
            if (emptyState) emptyState.remove();

            const filename = MediaUtils.getFilename(url);
            const extension = MediaUtils.getExtension(url);
            const isVideo = MediaUtils.isVideo(url);
            const cardId = `media-${btoa(url).replace(/[+/=]/g, '').slice(0, 12)}`;

            const cardHTML = `
                <div class="z-card-wrap">
                    <div class="z-card" id="${cardId}" data-url="${url}">
                        ${isVideo 
                            ? `<video src="${url}" preload="metadata" muted playsinline></video>
                               <div class="z-video-overlay"><div class="z-play-icon">${ICONS.play}</div></div>`
                            : `<img src="${url}" loading="lazy" alt="${filename}" crossorigin="anonymous">`
                        }
                        <div class="z-badge">${extension}</div>
                        <div class="z-check-overlay">
                            <div class="z-check-icon">${ICONS.check}</div>
                        </div>
                    </div>
                    <div class="z-filename" title="${filename}">${filename}</div>
                </div>
            `;

            const cardElement = document.createRange().createContextualFragment(cardHTML);
            const card = cardElement.querySelector('.z-card');
            
            card.addEventListener('click', () => this.toggleSelection(url, card));
            
            grid.appendChild(cardElement);
        }

        toggleSelection(url, cardElement) {
            if (state.selected.has(url)) {
                state.selected.delete(url);
                cardElement.classList.remove('selected');
            } else {
                state.selected.add(url);
                cardElement.classList.add('selected');
            }
            this.updateFooter();
        }

        selectAll() {
            const cards = document.querySelectorAll('.z-card');
            cards.forEach(card => {
                const url = card.dataset.url;
                if (url) {
                    state.selected.add(url);
                    card.classList.add('selected');
                }
            });
            this.updateFooter();
        }

        deselectAll() {
            state.selected.clear();
            document.querySelectorAll('.z-card.selected').forEach(card => {
                card.classList.remove('selected');
            });
            this.updateFooter();
        }

        updateUI() {
            this.updateCounter();
            this.updateFooter();
            
            const grid = document.getElementById('z-grid');
            const emptyState = grid.querySelector('.z-empty-state');
            
            if (state.captured.size === 0 && !emptyState) {
                grid.innerHTML = `
                    <div class="z-empty-state">
                        ${ICONS.download}
                        <h3>Nenhuma mídia encontrada</h3>
                        <p>Navegue pela página para escanear imagens e vídeos disponíveis</p>
                    </div>
                `;
            }
        }

        updateCounter() {
            const counter = document.getElementById('z-counter');
            if (counter) {
                counter.textContent = `${state.captured.size} ${state.captured.size === 1 ? 'arquivo' : 'arquivos'} encontrados`;
            }
        }

        updateFooter() {
            const footer = document.getElementById('z-footer');
            const count = state.selected.size;
            
            if (footer) {
                footer.classList.toggle('z-hidden', count === 0);
                
                const saveBtn = document.getElementById('btn-save');
                const zipBtn = document.getElementById('btn-zip');
                
                if (saveBtn) {
                    const countSpan = saveBtn.querySelector('.btn-count') || document.createElement('span');
                    countSpan.className = 'btn-count';
                    countSpan.textContent = count > 0 ? count.toString() : '';
                    if (!saveBtn.querySelector('.btn-count')) saveBtn.appendChild(countSpan);
                }
                
                if (zipBtn) {
                    const countSpan = zipBtn.querySelector('.btn-count') || document.createElement('span');
                    countSpan.className = 'btn-count';
                    countSpan.textContent = count > 0 ? count.toString() : '';
                    if (!zipBtn.querySelector('.btn-count')) zipBtn.appendChild(countSpan);
                }
            }
        }

        clearSelection() {
            state.selected.clear();
            document.querySelectorAll('.z-card.selected').forEach(card => {
                card.classList.remove('selected');
            });
            this.updateFooter();
        }

        clearAll() {
            state.captured.clear();
            state.selected.clear();
            const grid = document.getElementById('z-grid');
            if (grid) grid.innerHTML = '';
            this.updateUI();
        }
    }

    // Interface do usuário
    class UI {
        static init() {
            this.createUI();
            this.bindEvents();
            
            window.mediaScanner = new MediaScanner();
            mediaScanner.start();
            
            NotificationSystem.show('Media Download PRO Tool inicializado', 2000);
        }

        static createUI() {
            if (document.getElementById('zoid-root')) return;

            const root = document.createElement('div');
            root.id = 'zoid-root';
            // Removido botão redundante do header
            root.innerHTML = `
                <div id="zoid-fab" title="Abrir Media Center" aria-label="Abrir Media Center">
                    ${ICONS.download}
                </div>
                <div id="zoid-modal" aria-hidden="true" role="dialog" aria-labelledby="z-modal-title">
                    <div class="z-header">
                        <button class="z-btn" id="z-close" title="Fechar" aria-label="Fechar modal">
                            ${ICONS.close}
                        </button>
                        <div class="z-title">
                            <h1 id="z-modal-title">Media Center</h1>
                            <p id="z-counter">0 arquivos encontrados</p>
                        </div>
                        <div style="width: 44px;"></div> </div>
                    <div class="z-grid" id="z-grid">
                        <div class="z-empty-state">
                            ${ICONS.download}
                            <h3>Nenhuma mídia encontrada</h3>
                            <p>Navegue pela página para escanear imagens e vídeos disponíveis</p>
                        </div>
                    </div>
                    <div class="z-footer z-hidden" id="z-footer">
                        <div class="z-footer-main">
                            <button class="z-action-btn btn-save" id="btn-save">
                                ${ICONS.download} 
                                <span class="btn-text">Salvar Seleção</span>
                            </button>
                            <button class="z-action-btn btn-zip" id="btn-zip">
                                ${ICONS.zip} 
                                <span class="btn-text">Criar ZIP</span>
                            </button>
                        </div>
                        <div class="z-footer-secondary">
                            <button class="z-secondary-btn" id="btn-select-all">
                                ${ICONS.selectAll}
                                <span class="btn-text">Selecionar Tudo</span>
                            </button>
                            <button class="z-secondary-btn" id="btn-deselect">
                                ${ICONS.deselect}
                                <span class="btn-text">Deselecionar</span>
                            </button>
                            <button class="z-secondary-btn" id="btn-clear-all">
                                ${ICONS.close}
                                <span class="btn-text">Limpar Tudo</span>
                            </button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(root);
        }

        static bindEvents() {
            document.getElementById('zoid-fab').addEventListener('click', () => this.toggleModal(true));
            
            document.getElementById('z-close').addEventListener('click', () => this.toggleModal(false));
            
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && document.getElementById('zoid-modal').classList.contains('active')) {
                    this.toggleModal(false);
                }
            });
            
            document.getElementById('zoid-modal').addEventListener('click', (e) => {
                if (e.target.id === 'zoid-modal') {
                    this.toggleModal(false);
                }
            });
            
            document.getElementById('btn-save').addEventListener('click', () => {
                DownloadManager.downloadIndividual(state.selected);
            });
            
            document.getElementById('btn-zip').addEventListener('click', () => {
                DownloadManager.downloadAsZip(state.selected);
            });
            
            document.getElementById('btn-select-all').addEventListener('click', () => {
                if (mediaScanner) {
                    mediaScanner.selectAll();
                    NotificationSystem.show('Todos os itens selecionados');
                }
            });
            
            document.getElementById('btn-deselect').addEventListener('click', () => {
                if (mediaScanner) {
                    mediaScanner.deselectAll();
                    NotificationSystem.show('Seleção removida');
                }
            });
            
            document.getElementById('btn-clear-all').addEventListener('click', () => {
                if (mediaScanner) {
                    mediaScanner.clearAll();
                    NotificationSystem.show('Todas as mídias foram removidas');
                }
            });
        }

        static toggleModal(show) {
            const modal = document.getElementById('zoid-modal');
            const fab = document.getElementById('zoid-fab');
            
            if (show) {
                modal.classList.add('active');
                modal.setAttribute('aria-hidden', 'false');
                fab.style.display = 'none';
                
                if (mediaScanner) {
                    mediaScanner.updateUI();
                }
                
                modal.focus();
            } else {
                modal.classList.remove('active');
                modal.setAttribute('aria-hidden', 'true');
                fab.style.display = 'flex';
            }
        }
    }

    // Inicialização
    (function init() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => UI.init());
        } else {
            UI.init();
        }

        if (typeof GM_registerMenuCommand !== 'undefined') {
            GM_registerMenuCommand('Abrir Media Center', () => UI.toggleModal(true));
            GM_registerMenuCommand('Escanear Mídias', () => {
                if (mediaScanner) {
                    mediaScanner.performScan();
                    NotificationSystem.show('Scan de mídias iniciado');
                }
            });
            GM_registerMenuCommand('Limpar Tudo', () => {
                if (mediaScanner) {
                    mediaScanner.clearAll();
                    NotificationSystem.show('Todas as mídias foram removidas');
                }
            });
        }

        window.MediaDownloadTool = {
            state,
            scanner: mediaScanner,
            utils: MediaUtils,
            toggleModal: UI.toggleModal
        };

        console.log('Media Download PRO Tool v8.1 carregado com sucesso.');
    })();

})();
