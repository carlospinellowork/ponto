# Ponto

Controle de jornada e banco de horas que roda no celular (PWA). Os dados ficam só no aparelho.

- Bater entrada e saída (ou 4 batidas, com almoço)
- Jornada configurável (padrão 7h20, seg a dom com folga na sexta = 44h/semana)
- Banco de horas: o que passar num dia compensa no outro; folga usando o banco desconta a jornada
- Previsão da saída do dia e da saída que zera o banco
- Exporta Excel por mês ou período; backup e restauração em JSON

## Rodar

```bash
npm install
npm run dev          # só no PC
npm run dev:celular  # acessível pela rede local
npm test
npm run build
```

Publicado no GitHub Pages a cada push na `main`.
