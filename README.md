# Ponto

Controle de jornada e banco de horas que roda no celular (PWA). Os dados ficam só no aparelho.

- Primeiro acesso guiado (4 perguntas) e textos em linguagem simples, com ajuda "?" nos termos
- Bater chegada e saída (ou 4 batidas, com almoço), com anel de progresso e "Desfazer"
- Jornada por dia da semana (padrão 7h20, seg a dom com folga na sexta = 44h/semana)
- Banco de horas: o que passar num dia compensa no outro; folga usando o banco desconta a jornada
- Feriados nacionais automáticos (Carnaval e Corpus Christi opcionais)
- Aviso de batida esquecida, resumo da semana e planejador de folga
- Calendário colorido e gráfico do banco no mês
- Excel por mês ou período, resumo por WhatsApp, cópia de segurança com lembrete mensal
- Tema claro/escuro e letras maiores

## Rodar

```bash
npm install
npm run dev          # só no PC
npm run dev:celular  # acessível pela rede local
npm test
npm run build
```

Publicado no GitHub Pages a cada push na `main`.
