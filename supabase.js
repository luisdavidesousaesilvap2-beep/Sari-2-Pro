// ===== CONEXÃO COM O BANCO DE DADOS (SUPABASE) =====
// A chave abaixo é a chave PÚBLICA (publishable) do projeto.
// Ela foi feita para ficar no site. Nunca coloque aqui a chave secreta (service_role).
const SUPABASE_URL = 'https://olbleaktqvkcncfjllez.supabase.co';
const SUPABASE_KEY = 'sb_publishable_g65TaQXYmiBp48QpzmXK8g_ZXi3O4eY';

window.sariDB = null;
try {
  if (window.supabase) {
    window.sariDB = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
} catch (e) {
  console.warn('Supabase não carregou, usando armazenamento local.', e);
}
