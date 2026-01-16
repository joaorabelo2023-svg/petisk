# Trem Mineiro

Sistema de pedidos online exclusivo para o restaurante Trem Mineiro.

## Tecnologias
- Vite
- React
- TypeScript
- Tailwind CSS
- ShadCN UI
- Firebase (Firestore, Auth, Storage)
- React Hot Toast

## Como rodar o projeto

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Configure o arquivo `.env` com as variáveis do Firebase.
3. Inicie o projeto:
   ```bash
   npm run dev
   ```

## Funcionalidades
- Cardápio público com carrinho e checkout
- Painel administrativo para pedidos, produtos e estatísticas
- Integração completa com Firebase
- Suporte a pedidos via retirada ou delivery
- Responsivo para uso em celular e desktop
- Toasts de feedback para ações importantes

## (Opcional) QR Code
Gere um QR Code apontando para a URL do cardápio e coloque nas mesas do restaurante para acesso rápido pelo cliente.

## (Opcional) Rota /entregador
Implemente uma rota `/entregador` com painel simplificado para acompanhamento de pedidos em rota.

# Sistema Multi-Entregas (Uber, Glovo, Estafetas Próprias)

## Visão Geral
Este sistema permite ao administrador ativar/desativar provedores de entrega (Uber, Glovo, Estafetas próprias) e ao cliente escolher o método desejado no checkout. O backend valida e processa cada pedido conforme a configuração ativa.

---

## 1. Configuração Admin
- Acesse o painel admin (`/admin`).
- Ative/desative Uber, Glovo e Estafetas próprias usando os toggles.
- As opções são salvas em `config/deliverySettings` no Firestore.

---

## 2. Checkout
- O usuário só vê os provedores ativos.
- Se nenhum provedor estiver ativo, é exibida uma mensagem de indisponibilidade.
- A escolha do provedor é enviada ao backend e salva junto ao pedido (`deliveryProvider`).

---

## 3. Backend
- Cada endpoint de criação de entrega (Uber, Glovo, própria) valida se está ativo antes de processar.
- Se desativado, retorna erro 403.
- O campo `deliveryProvider` é salvo no pedido para rastreabilidade.

---

## 4. Webhooks
- Configure o webhook da Glovo para apontar para `/api/glovo-webhook.js`.
- O endpoint está pronto para receber e processar eventos.
- (Uber: siga documentação específica se necessário)

---

## 5. Testes Recomendados
- Ative/desative cada provedor e confira se o checkout reflete as opções corretamente.
- Tente criar pedidos com provedores desativados (deve ser bloqueado no backend).
- Faça pedidos com cada provedor ativo e verifique o Firestore.
- Simule eventos de webhook e confira o processamento.
- Teste feedback de erro ao usuário.

---

## 6. Segurança
- Nunca exponha credenciais de API no frontend.
- Use variáveis de ambiente para segredos.

---

## 7. Dúvidas
Para dúvidas técnicas, consulte a documentação dos parceiros:
- [Glovo LAAS API](https://logistics-docs.glovoapp.com/laas-partners/index.html)
- [Uber Direct API](https://developer.uber.com/docs/direct)
