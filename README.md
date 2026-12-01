# Orb Music para Windows

Aplicativo desktop oficial do Orb Music, criado com **WinUI 3, C# (.NET 8) e WebView2**.

## Download
[Baixar versões disponíveis](https://github.com/theusalbuquerque/orb-windows/releases)

**Compatibilidade:** Windows 10 (build 19041+) e Windows 11, x64. Requer WebView2 Runtime e conexão à internet.

## Recursos
- MiniPlayer, Now Playing, fila e biblioteca.
- Histórico e curtidas sincronizados com a conta Orb no Android.
- Letras sincronizadas, quando disponíveis, com navegação por linha.
- ThinSlider animado.
- Pareamento via QR.

**Atenção:** o Orb Switch por aproximação BLE ainda não está habilitado e segue em desenvolvimento.

## Versionamento
Formato oficial: X.X.X-Alpha.N.Nome (exemplo: 0.1.0-Alpha.11.Kinetic). N é o número sequencial da fase; a inicial do codinome segue A–Z, reiniciando em A após Z. A fase Beta e RC usam o mesmo formato, e versões estáveis usam X.X.X. O nome é informativo e não altera a precedência. O campo Version do projeto é a fonte da versão; a tag de release deve ser exatamente v + Version. Releases antigas permanecem inalteradas. O atualizador novo aceita tags antigas como v0.1.0-alpha10; a primeira atualização para o formato novo pode exigir instalação manual a partir de uma versão antiga.

## Compilar
Instale o .NET SDK 8. Execute `COMPILAR.cmd` ou `build-windows.ps1 -Publish`. O resultado estará na pasta `publish/`.

O GitHub Actions monta o instalador Windows quando uma tag de versão é publicada. O instalador ainda não é assinado digitalmente, podendo mostrar avisos do Windows SmartScreen.

Site: https://orbmusic.online
