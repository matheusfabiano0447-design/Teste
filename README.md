# FREE LANCER JHON

Painel inicial de vendas, produtos, pedidos, clientes, afiliados, comissões e saques. Aplicação Node.js + Express, com interface responsiva e armazenamento JSON.

## Executar localmente

1. Instale Node.js 20 ou superior.
2. No terminal, dentro da pasta do projeto:
   ```bash
   npm install
   cp .env.example .env
   npm start
   ```
3. Acesse `http://localhost:3000`.

Acesso inicial:
- E-mail: `admin@freelancerjhon.com`
- Senha: `Jhon@12345`

**Altere a senha e defina `JWT_SECRET` antes de publicar.** A conta inicial é criada automaticamente no primeiro início.

## Publicar no GitHub e Railway

1. Crie um repositório no GitHub e envie todos os arquivos desta pasta.
2. No Railway, selecione **New Project → Deploy from GitHub Repo** e escolha o repositório.
3. Em **Variables**, configure:
   - `NODE_ENV=production`
   - `DATA_DIR=/data`
   - `JWT_SECRET` com um valor aleatório longo
   - `ADMIN_EMAIL` com seu e-mail de administrador
   - `ADMIN_PASSWORD` com uma senha forte
4. Em **Volumes**, crie um volume e monte em `/data`. Isso preserva os dados JSON entre deploys e reinicializações.
5. Aguarde o deploy e gere um domínio público em **Settings → Networking → Generate Domain**.

## O que já funciona

- Login e cadastro de clientes.
- Perfis de administrador e cliente/afiliado.
- Cadastro, edição e desativação de produtos.
- Criação de pedidos por clientes.
- Confirmação manual de pagamento pelo administrador.
- Link e código de indicação.
- Geração de comissão quando o pedido de um cliente indicado é marcado como pago.
- Consulta de comissões e solicitação de saque por PIX.
- Aprovação, recusa e marcação de saques como pagos.
- Configuração da taxa de comissão e e-mail de suporte.
- Dashboard e indicadores básicos.

## Importante antes de vender de verdade

Este projeto é uma base funcional inicial, não um sistema financeiro ou gateway de pagamento pronto para produção. Os pagamentos são confirmados manualmente; não há integração PIX, cartão, antifraude, emissão fiscal ou envio automático de recargas. O armazenamento em JSON atende a uma primeira versão pequena; para operação comercial com vários usuários simultâneos, migre para PostgreSQL. Configure backups do volume, HTTPS (Railway fornece no domínio), senha forte e `JWT_SECRET` exclusivo. A taxa de comissão é aplicada no momento em que o pedido passa para pago; alterar a taxa depois não recalcula comissões antigas.

## Estrutura

- `server.js`: API, autenticação e regras de negócio.
- `public/index.html`: estrutura da interface.
- `public/styles.css`: estilos responsivos.
- `public/app.js`: navegação e telas do painel.
- `railway.json`: configuração de deploy.
