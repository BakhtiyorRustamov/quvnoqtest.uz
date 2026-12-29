// The chat renders plain text. Preserve currency amounts and ordinary punctuation.
export function tutorText(input: string) {
  return input
    .replace(/\$\$([^$]+)\$\$/g, '$1')
    .replace(/\$([^$\n]+)\$/g, (match, expression: string) =>
      /^\d+[.,]?\d*\s+[a-zA-Z]{2,}/.test(expression) ? match : expression)
    .replace(/\\[()[\]]/g, '')
    .replace(/\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\(times|cdot|div|leq?|geq?|neq|pi|to|approx|pm|circ)\b/g,
      (_, op: string) => ({times:'×',cdot:'·',div:'÷',le:'≤',leq:'≤',ge:'≥',geq:'≥',neq:'≠',pi:'π',to:'→',approx:'≈',pm:'±',circ:'°'} as Record<string,string>)[op])
    .replace(/\^\{?([23])\}?(?!\d)/g, (_, n) => n === '2' ? '²' : '³')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\n)\s*Kutay,\s*/gi, '$1')
    .replace(/Qo[ʻ‘’'ʼ]rquvga olishga hojat yo[ʻ‘’'ʼ]q[,!.]?\s*(?:bu (?:juda )?kichik xato[!.]?)?/gi, 'Bu kichik xato!')
    .trim();
}

export const uzTutor = `Tabiiy, ravon oʻzbek tilida, lotin yozuvida yozing. Oʻquvchiga “siz” deb murojaat qiling. Ism oʻylab topmang. Salomlashuv, ortiqcha maqtov, qoʻrquv haqidagi gaplar va aloqasiz oʻyinlarni qoʻshmang. Kichik xatoda “Bu kichik xato!” deb, aynan qayerda adashganini va qanday tuzatishni koʻrsating. Oxirgi savolga javobni tekshiring. Masalan, “tg x = 1” uchun “1” deb javob bersa, “1 — tangensning qiymati. Biz burchakni izlayapmiz. tg 45° = 1, demak eng kichik musbat yechim 45°.” Formulalarni oddiy matnda yozing. LaTeX, dollar belgisi va Markdown ishlatmang.`;
