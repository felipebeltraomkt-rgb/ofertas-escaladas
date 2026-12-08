// Decide se a execução agendada (de hora em hora) deve minerar agora, conforme o intervalo escolhido no painel.
import fs from 'node:fs';
const ler = (f, p) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return p; } };
export function deveRodar({ evento, intervaloHoras, ultimaExecucao, agora = Date.now() }) {
  if (evento !== 'schedule') return { rodar: true, motivo: 'pedido manual' };
  if (!intervaloHoras) return { rodar: false, motivo: 'atualização automática desligada' };
  if (!ultimaExecucao) return { rodar: true, motivo: 'nenhuma mineração anterior' };
  const horas = (agora - new Date(ultimaExecucao)) / 36e5;
  return horas >= intervaloHoras - 0.25
    ? { rodar: true, motivo: `última mineração há ${horas.toFixed(1)} h (intervalo ${intervaloHoras} h)` }
    : { rodar: false, motivo: `próxima em ${(intervaloHoras - horas).toFixed(1)} h` };
}
if (process.argv[1]?.endsWith('agenda.mjs')) {
  const cfg = ler('data/config.json', {});
  const ult = ler('data/execucoes.json', [])[0];
  const r = deveRodar({ evento: process.env.EVENTO, intervaloHoras: cfg.intervaloHoras ?? 6, ultimaExecucao: ult?.inicio });
  console.log(r.motivo);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `rodar=${r.rodar}\n`);
}
