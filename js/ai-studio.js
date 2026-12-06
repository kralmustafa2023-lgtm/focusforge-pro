// FocusForge Pro AI study tools. Exposes a browser global; no ES modules.
(function (root) {
  'use strict';

  const STORAGE_KEY = 'focusforge_groq_key';
  const MAX_TEXT_LENGTH = 18000;
  const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

  function getApiKey() {
    try { return root.localStorage.getItem(STORAGE_KEY) || ''; } catch (_) { return ''; }
  }

  function setApiKey(key) {
    const value = String(key == null ? '' : key).trim();
    if (!value) throw new Error('Geçerli bir Groq API anahtarı girin.');
    try { root.localStorage.setItem(STORAGE_KEY, value); }
    catch (_) { throw new Error('API anahtarı tarayıcıda kaydedilemedi.'); }
  }

  function clearApiKey() {
    try { root.localStorage.removeItem(STORAGE_KEY); } catch (_) { /* storage unavailable */ }
  }

  function extractTextFromFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('Lütfen bir dosya seçin.'));
      const name = String(file.name || '').toLowerCase();
      if (/\.(txt|md)$/.test(name)) {
        if (typeof root.FileReader !== 'function') return reject(new Error('Dosya okuyucu kullanılamıyor.'));
        const reader = new root.FileReader();
        reader.onload = function () { resolve(String(reader.result || '').slice(0, MAX_TEXT_LENGTH)); };
        reader.onerror = function () { reject(new Error('Dosya okunamadı.')); };
        reader.readAsText(file);
        return;
      }
      if (/\.pdf$/.test(name) || file.type === 'application/pdf') {
        const pdfjs = root.pdfjsLib;
        if (!pdfjs || typeof pdfjs.getDocument !== 'function') {
          return reject(new Error('PDF.js yüklenemedi. PDF dosyası okunamıyor.'));
        }
        let loading;
        // PDF.js accepts a Uint8Array/ArrayBuffer; resolve File.arrayBuffer before loading.
        Promise.resolve(file.arrayBuffer ? file.arrayBuffer() : file)
          .then(function (data) {
            try { loading = pdfjs.getDocument({ data: data }); }
            catch (_) { throw new Error('PDF dosyası açılamadı.'); }
            return loading.promise || loading;
          })
          .then(async function (pdf) {
            const pages = [];
            for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
              const page = await pdf.getPage(pageNo);
              const content = await page.getTextContent();
              pages.push((content.items || []).map(function (item) { return item.str || ''; }).join(' '));
              if (pages.join('\n').length >= MAX_TEXT_LENGTH) break;
            }
            resolve(pages.join('\n').slice(0, MAX_TEXT_LENGTH));
          })
          .catch(function (error) { reject(error instanceof Error ? error : new Error('PDF metni çıkarılamadı.')); });
        return;
      }
      reject(new Error('Desteklenmeyen dosya türü. .txt, .md veya .pdf seçin.'));
    });
  }

  async function callGroq(systemPrompt, userText, model) {
    const key = getApiKey();
    if (!key) throw new Error('Groq API anahtarı kayıtlı değil.');
    if (typeof root.fetch !== 'function') throw new Error('Bu tarayıcı API isteklerini desteklemiyor.');
    let response;
    try {
      response = await root.fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({
          model: model || DEFAULT_MODEL,
          messages: [
            { role: 'system', content: String(systemPrompt || '') },
            { role: 'user', content: String(userText || '').slice(0, MAX_TEXT_LENGTH) },
          ],
          temperature: 0.5,
        }),
      });
    } catch (_) { throw new Error('Groq API bağlantısı kurulamadı. İnternet bağlantınızı kontrol edin.'); }
    let data;
    try { data = await response.json(); } catch (_) { data = {}; }
    if (!response.ok) {
      const detail = data && data.error && data.error.message;
      if (response.status === 401) throw new Error('Groq API anahtarı geçersiz.');
      if (response.status === 429) throw new Error('Groq istek sınırına ulaşıldı. Biraz sonra tekrar deneyin.');
      throw new Error(detail || ('Groq API isteği başarısız oldu (' + response.status + ').'));
    }
    const result = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof result !== 'string' || !result.trim()) throw new Error('Groq boş bir yanıt döndürdü.');
    return result.trim();
  }

  function sentences(text) {
    return String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function parseJson(text) {
    const cleaned = String(text).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    try { return JSON.parse(cleaned); } catch (_) {
      const start = cleaned.indexOf('['), end = cleaned.lastIndexOf(']');
      if (start >= 0 && end > start) {
        try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (_) { /* handled below */ }
      }
      throw new Error('Yapay zekâ yanıtı geçerli JSON biçiminde değil.');
    }
  }

  async function generateFlashcards(text, count) {
    count = Math.max(1, Math.min(20, Number(count) || 6));
    const source = String(text || '').slice(0, MAX_TEXT_LENGTH);
    if (!getApiKey()) {
      return sentences(source).slice(0, count).map(function (sentence, i) {
        const short = sentence.length > 150 ? sentence.slice(0, 147) + '…' : sentence;
        return { deck: 'Ders Kartları', front: 'Bu bölümdeki temel bilgi nedir? (' + (i + 1) + ')', back: short };
      });
    }
    const raw = await callGroq('Türkçe bilgi kartları hazırla. Yalnızca JSON dizi döndür: [{"deck":"...","front":"...","back":"..."}].',
      'Metinden ' + count + ' bilgi kartı üret.\n\n' + source);
    const result = parseJson(raw);
    if (!Array.isArray(result)) throw new Error('Bilgi kartları listesi oluşturulamadı.');
    return result.slice(0, count).filter(function (card) { return card && card.front && card.back; }).map(function (card) {
      return { deck: String(card.deck || 'Ders Kartları'), front: String(card.front), back: String(card.back) };
    });
  }

  async function generateSummary(text) {
    const source = String(text || '').slice(0, MAX_TEXT_LENGTH);
    if (!getApiKey()) return sentences(source).slice(0, 5).map(function (s) { return '• ' + s; }).join('\n');
    return callGroq('Türkçe, açık ve kısa bir ders özeti yaz. Önemli noktaları madde işaretleriyle ver; yalnızca özeti döndür.', source);
  }

  async function generateQuiz(text, count) {
    count = Math.max(1, Math.min(20, Number(count) || 5));
    const source = String(text || '').slice(0, MAX_TEXT_LENGTH);
    if (!getApiKey()) {
      const list = sentences(source);
      return list.slice(0, count).map(function (sentence, i) {
        const answer = sentence.length > 110 ? sentence.slice(0, 107) + '…' : sentence;
        const distractors = list.filter(function (s) { return s !== sentence; }).slice(0, 3).map(function (s) { return s.length > 110 ? s.slice(0, 107) + '…' : s; });
        while (distractors.length < 3) distractors.push('Bu bilgi metinde belirtilmemiştir.');
        const options = [answer].concat(distractors);
        const answerIndex = i % 4;
        const correct = options.splice(0, 1)[0]; options.splice(answerIndex, 0, correct);
        return { question: 'Aşağıdakilerden hangisi metinde yer almaktadır?', options: options, answerIndex: answerIndex, explanation: sentence };
      });
    }
    const raw = await callGroq('Türkçe çoktan seçmeli quiz üret. Yalnızca JSON dizi döndür: [{"question":"...","options":["A","B","C","D"],"answerIndex":0,"explanation":"..."}]. answerIndex 0-3 arası olsun.',
      'Metne dayalı ' + count + ' soru hazırla. Her soruda tam 4 seçenek ve tek doğru cevap olsun.\n\n' + source);
    const result = parseJson(raw);
    if (!Array.isArray(result)) throw new Error('Quiz soruları oluşturulamadı.');
    return result.slice(0, count).filter(function (q) {
      return q && q.question && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(Number(q.answerIndex)) && Number(q.answerIndex) >= 0 && Number(q.answerIndex) <= 3;
    }).map(function (q) {
      return { question: String(q.question), options: q.options.map(String), answerIndex: Number(q.answerIndex), explanation: String(q.explanation || '') };
    });
  }

  const DEFAULT_STUDY_SCHEDULE = {
    title: 'Haftalık Ders Çalışma Programı',
    days: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'],
    rows: [
      { time: '16:00 - 17:00', cells: ['Matematik', 'Fizik', 'Edebiyat', 'Kimya', 'İngilizce'] },
      { time: '17:30 - 18:30', cells: ['Soru Çözümü', 'Paragraf', 'Matematik', 'Tekrar', 'Deneme'] },
    ],
  };

  function localStudySchedule(promptText, currentSchedule) {
    const prompt = String(promptText || '');
    const namedDays = DEFAULT_STUDY_SCHEDULE.days.filter(function (day) {
      return prompt.toLocaleLowerCase('tr').indexOf(day.toLocaleLowerCase('tr')) >= 0;
    });
    const countMatch = prompt.match(/\b(3|5|6|7)\s*(?:gün|gun)\b/i);
    let days = namedDays.length ? namedDays : null;
    if (!days && countMatch) {
      const week = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
      days = week.slice(0, Number(countMatch[1]));
    }
    if (!days) {
      const source = currentSchedule && Array.isArray(currentSchedule.days) && Array.isArray(currentSchedule.rows)
        ? currentSchedule : DEFAULT_STUDY_SCHEDULE;
      return JSON.parse(JSON.stringify(source));
    }
    const subjects = ['Matematik', 'Fizik', 'Edebiyat', 'Kimya', 'İngilizce', 'Biyoloji', 'Tarih'];
    const source = currentSchedule && Array.isArray(currentSchedule.rows) ? currentSchedule : null;
    const rows = (source && source.rows.length ? source.rows : DEFAULT_STUDY_SCHEDULE.rows).map(function (row, rowIndex) {
      return {
        time: String(row.time || (rowIndex === 0 ? '16:00 - 17:00' : '17:30 - 18:30')),
        cells: days.map(function (_, index) {
          return row.cells && row.cells[index] ? String(row.cells[index]) : subjects[(index + rowIndex) % subjects.length];
        }),
      };
    });
    return { title: String((source && source.title) || DEFAULT_STUDY_SCHEDULE.title), days: days, rows: rows };
  }

  async function generateStudySchedule(promptText, currentSchedule) {
    if (!getApiKey()) return localStudySchedule(promptText, currentSchedule);
    const context = currentSchedule ? '\n\nMevcut program: ' + JSON.stringify(currentSchedule) +
      '\nKullanıcının düzenleme isteğini mevcut tabloya uygula. Her rows[i].cells.length, days.length değerine eşit olsun.' : '';
    const raw = await callGroq(
      'Bir ders çalışma programı oluştur veya düzenle. Türkçe yanıt ver ve yalnızca geçerli JSON döndür: { "title": "...", "days": ["..."], "rows": [{ "time": "16:00 - 17:00", "cells": ["..."] }] }. Her satır için cells dizisinin uzunluğu days dizisinin uzunluğuna eşit olmalı. JSON dışında metin ekleme.',
      String(promptText || 'Dengeli bir haftalık ders çalışma programı oluştur.') + context
    );
    const result = parseJson(raw);
    if (!result || typeof result !== 'object' || typeof result.title !== 'string' ||
        !Array.isArray(result.days) || !Array.isArray(result.rows)) {
      throw new Error('Ders programı geçerli JSON biçiminde oluşturulamadı.');
    }
    result.days = result.days.map(String);
    result.rows = result.rows.filter(function (row) { return row && Array.isArray(row.cells); }).map(function (row) {
      const cells = row.cells.map(String).slice(0, result.days.length);
      while (cells.length < result.days.length) cells.push('');
      return { time: String(row.time || ''), cells: cells };
    });
    return result;
  }

  function generateWeeklyCoachReport(stats) {
    const data = stats && typeof stats === 'object' ? stats : {};
    const number = function (value) {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    };
    const todayMin = number(data.todayMin);
    const weekMin = number(data.weekMin);
    const dailyGoalMin = number(data.dailyGoalMin);
    const completedTasks = number(data.completedTasks);
    const totalTasks = number(data.totalTasks);
    const bestStreak = number(data.bestStreak);
    const weeklyData = Array.isArray(data.weeklyData) ? data.weeklyData : [];
    const minutesPerDay = weeklyData.map(function (day) {
      if (typeof day === 'number') return number(day);
      if (typeof day === 'string') return number(day);
      return number(day && (day.minutes != null ? day.minutes : day.focusMin != null ? day.focusMin : day.focusMinutes != null ? day.focusMinutes : day.value));
    });
    const activeDays = minutesPerDay.filter(function (minutes) { return minutes > 0; }).length;
    const average = activeDays ? Math.round(weekMin / Math.max(1, weeklyData.length || 7)) : 0;
    const taskRate = totalTasks ? Math.round(completedTasks / totalTasks * 100) : 0;
    const goalRate = dailyGoalMin ? Math.round(weekMin / (dailyGoalMin * 7) * 100) : 0;
    const level = data.levelInfo && typeof data.levelInfo === 'object'
      ? String(data.levelInfo.name || data.levelInfo.title || data.levelInfo.level || '') : String(data.levelInfo || '');
    const formatHours = function (minutes) {
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      return hours ? hours + ' sa ' + rest + ' dk' : rest + ' dk';
    };

    if (getApiKey()) {
      const context = {
        todayMin: todayMin,
        weekMin: weekMin,
        dailyGoalMin: dailyGoalMin,
        weeklyData: data.weeklyData || [],
        completedTasks: completedTasks,
        totalTasks: totalTasks,
        bestStreak: bestStreak,
        levelInfo: data.levelInfo || null,
      };
      return callGroq(
        'Bir öğrencinin son 7 günlük odak verilerini analiz eden destekleyici bir Türkçe koçsun. Kısa ve net yaz; önce performansını veriye dayanarak değerlendir, sonra tam 3 somut ve uygulanabilir gelişim önerisini maddeler halinde sun. Gerçekçi, motive edici ol; veride olmayan bilgi uydurma. Düz metin kullan.',
        'Son 7 günlük öğrenci istatistikleri:\n' + JSON.stringify(context) + '\nBugünkü odak süresi de bağlam için verilmiştir.'
      );
    }

    let assessment;
    if (weekMin === 0) assessment = 'Bu hafta henüz odak süresi birikmemiş; küçük bir başlangıç hedefi koyup ritmi kurabilirsin.';
    else if (dailyGoalMin && goalRate >= 100) assessment = 'Harika iş: haftalık hedefinin yaklaşık %' + goalRate + ' kadarına ulaştın; istikrarlı emeğin karşılığını veriyor.';
    else if (dailyGoalMin && goalRate >= 60) assessment = 'İyi ilerliyorsun: haftalık hedefinin yaklaşık %' + goalRate + ' kadarı tamam; düzenli kısa oturumlarla hedefe yaklaşabilirsin.';
    else assessment = 'Bu hafta ' + formatHours(weekMin) + ' odaklandın. İlerlemeni güçlendirmek için süreyi küçük ve düzenli adımlarla artırabilirsin.';

    const suggestions = [];
    if (activeDays < 5) suggestions.push('Önümüzdeki hafta en az 5 güne 20 dakikalık odak oturumu yerleştir.');
    else suggestions.push('Odağını korumak için her çalışma gününde aynı saatte kısa bir başlangıç rutini uygula.');
    if (dailyGoalMin && weekMin < dailyGoalMin * 7) suggestions.push('Günlük hedefini tek seferde değil, iki kısa oturuma böl ve her oturum sonunda tamamlandı olarak işaretle.');
    else suggestions.push('Verimli geçen bir oturumu not et ve benzer derslerde aynı süre ve yöntemi dene.');
    if (totalTasks && taskRate < 70) suggestions.push('Her gün en fazla 3 öncelikli görev seç; büyük görevleri 25 dakikalık parçalara ayır.');
    else if (bestStreak > 0) suggestions.push('En iyi serin ' + bestStreak + ' gün; gelecek hafta bu seriyi bir gün uzatmayı hedefle.');
    else suggestions.push('Oturumdan önce tek bir net görev belirle ve bitince kısa bir mola ver.');

    const details = ['Haftalık odak: ' + formatHours(weekMin) + ' (günlük ortalama yaklaşık ' + formatHours(average) + ').'];
    if (todayMin) details.push('Bugün şimdiye kadar ' + formatHours(todayMin) + ' odaklandın.');
    if (totalTasks) details.push('Görevlerin ' + completedTasks + '/' + totalTasks + ' tanesini tamamladın (%' + taskRate + ').');
    if (level) details.push('Mevcut seviyen: ' + level + '.');
    return assessment + '\n' + details.join(' ') + '\n\nGelecek hafta için 3 öneri:\n• ' + suggestions.slice(0, 3).join('\n• ');
  }

  root.FocusAI = {
    getApiKey: getApiKey,
    setApiKey: setApiKey,
    clearApiKey: clearApiKey,
    extractTextFromFile: extractTextFromFile,
    callGroq: callGroq,
    generateFlashcards: generateFlashcards,
    generateSummary: generateSummary,
    generateQuiz: generateQuiz,
    generateStudySchedule: generateStudySchedule,
    generateWeeklyCoachReport: generateWeeklyCoachReport,
  };
})(window);
