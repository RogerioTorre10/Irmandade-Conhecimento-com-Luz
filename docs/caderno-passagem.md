# Caderno de Recordações: onde paramos (13/12/2026)

## Pronto (em branches, aguardando OK do Rogério)
- Backend `lumen-backend-api`, branch `claude/caderno-venda` (base `principal`):
  - `cadernos.py`: código da compra CR-XXXX-XXXX (1 código = 1 caderno), prazo de 6 meses
    (depois só leitura), letra por página (`fonte`) e do título, rotas `compra/verificar`,
    `compra/reenviar`, `admin/cortesia`.
  - `jornada_hotmart.py`: o webhook manda para o caderno as compras do produto em
    `CADERNO_PRODUCT_IDS` (não cria licença da Jornada).
  - `main.py`: liga o router do caderno e o cabeçalho X-Caderno-Chave no CORS
    (antes isso NÃO estava em produção).
- Site, branch `caderno-venda` (base `main`): `public/caderno.html` com tela do código,
  reenvio por e-mail, 7 letras, prazo no painel da dona. `COMPRA_URL` vazio até existir o
  produto na Hotmart (mostra "Em breve à venda").
- Homolog: PR #34 (backend → develop) e PR #162 (site → develop), criação liberada sem código.

## Falta
1. Hotmart pronta pela Lumen: produto 9248001, checkout https://pay.hotmart.com/L108945157D, webhook com Jornada (8199566) + Caderno (9248001). Vendas suspensas até o deploy.
2. Criar o produto na Hotmart junto com o Rogério (R$ 39,90, 16+, 6 meses, até 50 amigos).
3. No Render (produção): `CADERNO_PRODUCT_IDS=<id do produto>`; conferir que o webhook da
   Hotmart do produto novo aponta para /api/hotmart/webhook com o mesmo hottok.
4. Preencher `COMPRA_URL` no caderno.html com o link do checkout; merge dos dois branches.
5. Teste real: primeira compra (exemplar da Ju) → e-mail com código → criar → convidar.
6. Depois: recursos de IA (Retrato da Amizade, PDF, Conversa com o Guia).
