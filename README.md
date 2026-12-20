# SmartEDTV-SITE

Cópia estática do site da **SmartED TV** — IPTV 4K com canais, filmes e séries.

## Estrutura

- `index.html` — página única (hero, benefícios, planos, FAQ e contato)
- `assets/` — CSS, JavaScript e imagens do site
- `favicon.ico` / `favicon.svg` — ícones
- `llms.txt` — resumo do serviço para buscadores/IA

## Como publicar

Suba os arquivos desta pasta em qualquer hospedagem estática (Vercel, Netlify, GitHub Pages etc.). Não é necessário build.

## Solução de problemas

**Tela preta ao abrir no celular?**

Este site é 100% estático: não usa React nem depende de servidor. Se ainda assim a tela ficar preta em algum aparelho ou navegador (comum em navegadores *beta*, como o Chrome Beta no Android), teste primeiro no Chrome estável. Como último recurso, adicione este trecho antes de `</body>` no `index.html`:

```css
<style>
@media (max-width:640px){
  header{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
  #top iframe{display:none}
}
</style>
```

Isso desativa o desfoque do cabeçalho e o vídeo de fundo apenas no celular, evitando falhas de renderização de GPU.

## Contato

- WhatsApp: https://wa.me/5511977888609
