# Diário de Treino

Aplicativo web / PWA estático para registrar treinos de musculação, controlar intervalos de descanso e acompanhar a evolução das cargas no celular ou computador, com funcionamento offline-first e sincronização na nuvem via Supabase.

## Recursos

- **Offline-first**: lê e grava sempre no `localStorage` do aparelho e sincroniza em segundo plano quando há internet.
- **4 abas fixas**:
  - **Treinar**: seleção automática da ficha do dia (A, B, C, D ou Livre), histórico da última carga por exercício, séries com cronômetro de descanso flutuante (`+15 s` e vibração) e botão para adicionar/remover séries e exercícios.
  - **Histórico**: treinos do mais recente ao mais antigo com exclusão segura em dois toques (sincronizada via exclusão lógica).
  - **Evolução**: gráfico de linha em SVG feito à mão (últimos 12 treinos), recorde, última carga e variação total.
  - **Backup e Conta**: exportação/importação em JSON sem duplicar registros, login com e-mail/senha, criação de conta e recuperação de senha.
- **PWA instalável**: funciona na tela inicial do iPhone e Android, respeitando áreas seguras (`safe-area-inset`) e tema claro/escuro automático.

---

## Passo a passo de configuração e publicação

### 1. Rodar localmente

Como o projeto usa ES Modules (`type="module"`), abra por um servidor HTTP estático (não abra o `index.html` direto via `file://`).

Com Python:

```bash
python -m http.server 8080
```

Ou com Node.js:

```bash
npx serve . -l 8080
```

Acesse `http://localhost:8080` no navegador.

---

### 2. Criar o projeto no Supabase e rodar o schema

1. Acesse [supabase.com](https://supabase.com), crie um novo projeto e aguarde o provisionamento.
2. No menu lateral, abra **SQL Editor**.
3. Copie todo o conteúdo do arquivo [`supabase/schema.sql`](supabase/schema.sql), cole no editor e clique em **Run**.
4. Isso criará a tabela `public.workouts`, o índice `(user_id, updated_at)`, o trigger de atualização automática de `updated_at`, as políticas RLS restritas a usuários autenticados e o suporte opcional a Realtime.

---

### 3. Configurar as URLs de autenticação no Supabase

1. No painel do Supabase, acesse **Authentication** → **URL Configuration**.
2. Em **Site URL**, coloque o endereço final do seu site na Vercel (ex.: `https://diario-de-treino.vercel.app`).
3. Em **Redirect URLs**, adicione:
   - `https://diario-de-treino.vercel.app/**` (seu domínio da Vercel)
   - `http://localhost:8080` e `http://localhost:8080/**` (substitua `8080` pela porta usada localmente).

---

### 4. Preencher `config.js`

1. No Supabase, acesse **Project Settings** → **API**.
2. Copie a **Project URL** e a chave pública **`anon` `public`** (nunca use a `service_role` key no frontend).
3. Cole os valores no arquivo [`config.js`](config.js):

```js
export const SUPABASE_URL = 'https://seu-projeto.supabase.co';
export const SUPABASE_ANON_KEY = 'sua-anon-key-publica';
```

---

### 5. Subir para o GitHub

Na pasta do projeto, execute:

```bash
git init
git add .
git commit -m "Versão inicial do Diário de Treino"
```

Crie um repositório no GitHub e envie o código:

```bash
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/diario-de-treino.git
git push -u origin main
```

---

### 6. Publicar na Vercel

1. Acesse [vercel.com](https://vercel.com) e clique em **Add New…** → **Project**.
2. Importe o repositório do GitHub.
3. Em **Framework Preset**, selecione **Other**.
4. Deixe **Build Command** vazio e **Output Directory** vazio/padrão (raiz `.`).
5. Clique em **Deploy**.

---

### 7. Instalar no celular (PWA)

- **iPhone (Safari)**: abra a URL da Vercel no Safari, toque no botão **Compartilhar** e escolha **Adicionar à Tela de Início**.
- **Android (Chrome)**: abra a URL da Vercel no Chrome, toque no menu (`⋮`) e selecione **Instalar aplicativo** ou **Adicionar à tela inicial**.
