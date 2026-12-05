#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Atualiza a aba Info do app "O plano perfeito" (arquivo info.json).

O que este script faz, passo a passo:
  1. Baixa as notícias mais recentes de feeds RSS públicos e gratuitos
     (BBC Brasil, DW Brasil, Poder360, InfoMoney, CNN Brasil e G1).
     Nenhuma dessas fontes pede chave de API nem senha.
  2. Separa as notícias por categoria da aba Info: Geopolítica,
     Política BR, Finanças e Investimentos (no máximo 3 por categoria).
  3. Mantém os itens fixos que não vêm de notícia: o aviso de Teorias
     (sempre marcado como não verificado), os Eventos (Web Summit Rio
     2027 e Futurecom) e o recado de Empregos para suporte de TI no Rio.
  4. Grava tudo em info.json. O app lê esse arquivo ao abrir e mostra
     as notícias novas sem precisar mexer no index.html.

Regras de segurança (importantes):
  - Se uma fonte estiver fora do ar, o script ignora só ela e segue
    com as outras. Se TODAS falharem, ele não apaga nada: mantém o
    info.json antigo e termina sem erro, para o site nunca ficar vazio.
  - Se as notícias novas forem iguais às que já estão no arquivo, o
    script não regrava nada. Assim o GitHub só faz um novo deploy
    quando há notícia nova de verdade (economiza os 500 builds/mês
    gratuitos do Cloudflare).
  - O script só usa a biblioteca padrão do Python: não precisa
    instalar nada (nada de pip).

Como testar na sua máquina (opcional):
  python3 scripts/update_info.py
  (rode dentro da pasta do repositório; ele lê/grava o info.json dali)
"""

import html
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

try:
    from zoneinfo import ZoneInfo
    FUSO_BRASILIA = ZoneInfo("America/Sao_Paulo")
except Exception:  # pragma: no cover - ambiente sem tzdata
    from datetime import timedelta
    FUSO_BRASILIA = timezone(timedelta(hours=-3))

# Caminho do arquivo de dados: sempre ao lado do index.html, na raiz.
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INFO_JSON = os.path.join(BASE_DIR, "info.json")

# --- Fontes de notícias (RSS públicos, sem chave de API) --------------------
# Cada fonte já nasce com a categoria da aba Info em que ela entra.
# O 4º elemento (True/False) diz se a fonte é de finanças: só nessas
# o script procura notícias de investimento e de emprego para as
# categorias "Investimentos" e "Empregos".
FONTES = [
    # Geopolítica (mundo)
    ("DW Brasil", "https://rss.dw.com/xml/rss-br-all", "Geopolítica", False),
    ("G1 Mundo", "https://g1.globo.com/rss/g1/mundo/", "Geopolítica", False),
    # Política do Brasil
    ("BBC Brasil", "https://www.bbc.com/portuguese/index.xml", "Política BR", False),
    ("Poder360", "https://www.poder360.com.br/feed/", "Política BR", False),
    ("G1 Brasil", "https://g1.globo.com/rss/g1/brasil/", "Política BR", False),
    # Finanças e investimentos
    ("InfoMoney", "https://www.infomoney.com.br/feed/", "Finanças", True),
    ("CNN Brasil", "https://www.cnnbrasil.com.br/feed/", "Finanças", True),
    ("G1 Economia", "https://g1.globo.com/rss/g1/economia/", "Finanças", True),
]

# Expressões que indicam que a notícia é sobre investir (bolsa, juros...).
# ATENÇÃO: são palavras inteiras, com limite de palavra (\b). Usar só
# "invest" daria errado, porque casaria com "investigação" e colocaria
# notícia de crime na categoria Investimentos.
PADRAO_INVESTIMENTO = re.compile(
    r"\b(investimento|investimentos|investidor|investidores|bolsa|ibovespa|"
    r"selic|tesouro|cdb|ações|ação|fundos de investimento|dividendos?|"
    r"juros|renda fixa|b3|bitcoin|criptomoeda)\b"
)
# Expressões que indicam vaga de emprego.
PADRAO_EMPREGO = re.compile(
    r"\b(vaga|vagas|emprego|empregos|contrata|contratação|processo seletivo)\b"
)

# Títulos que NÃO são notícia de finanças (resultados de loteria etc.):
# o feed da InfoMoney traz esses itens e eles poluiriam a aba Finanças.
IGNORAR_TITULOS = (
    "loteria", "lotomania", "dia de sorte", "mega-sena", "quina",
    "resultado do concurso", "sorteio", "lotofácil", "dupla sena",
)

MAX_POR_CATEGORIA = 3   # no máximo 3 notícias por categoria
MAX_RESUMO = 220        # resumo com no máximo 220 letras
MAX_TITULO = 140        # título com no máximo 140 letras

# --- Itens fixos (não vêm de notícia; ficam sempre no final) ---------------
ITEM_TEORIAS = {
    "c": "Teorias",
    "t": "Teorias e conspirações — não verificadas",
    "s": "Circulam narrativas sobre controle de dados, moedas digitais e "
         "bastidores da geopolítica. Ficam aqui marcadas como NÃO "
         "VERIFICADAS: conheça o que circula, confira em fontes "
         "primárias antes de acreditar ou compartilhar.",
    "src": "",
    "sl": "",
}

ITEM_EMPREGOS_FIXO = {
    "c": "Empregos",
    "t": "Suporte de TI no Rio — seu movimento",
    "s": "Você já acompanha vagas de Analista de Suporte N1/Júnior, "
         "Técnico de Suporte e Service Desk. Diferencial: juntar "
         "experiência de fibra óptica com atendimento documentado.",
    "src": "",
    "sl": "",
}

ITENS_EVENTOS = [
    {
        "c": "Eventos",
        "t": "Web Summit Rio 2027 — 14 a 17 de junho de 2027 · Riocentro, Rio",
        "s": "O maior encontro de tecnologia do Rio, no seu quintal: "
             "startups, investidores e empresas de tech. Networking "
             "direto para carreira em TI. Pré-inscrição aberta no site oficial.",
        "src": "https://rio.websummit.com/en/",
        "sl": "Site oficial — Web Summit Rio",
    },
    {
        "c": "Eventos",
        "t": "Futurecom — principal evento de telecom da América Latina",
        "s": "Fibra, 5G e infraestrutura digital. A edição 2026 já "
             "aconteceu; vale acompanhar a próxima edição como radar "
             "do seu setor.",
        "src": "https://www.futurecom.com.br/",
        "sl": "Futurecom — site oficial",
    },
]


def limpar_texto(texto):
    """Tira tags HTML, espaços extras e corta no tamanho máximo."""
    if not texto:
        return ""
    texto = re.sub(r"<[^>]+>", " ", texto)   # remove <p>, <a> etc.
    texto = html.unescape(texto)             # &amp; vira &, &quot; vira "
    texto = re.sub(r"\s+", " ", texto).strip()
    return texto


def baixar_feed(url):
    """Baixa um RSS e devolve a lista de notícias (título, link, resumo)."""
    requisicao = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (O-plano-perfeito; atualizacao-automatica)"},
    )
    with urllib.request.urlopen(requisicao, timeout=25) as resposta:
        dados = resposta.read()
    raiz = ET.fromstring(dados)
    noticias = []
    for item in raiz.findall(".//item"):
        titulo = limpar_texto(item.findtext("title"))[:MAX_TITULO]
        link = (item.findtext("link") or "").strip()
        resumo = limpar_texto(item.findtext("description"))[:MAX_RESUMO]
        if titulo and link.startswith("http"):
            noticias.append({"titulo": titulo, "link": link, "resumo": resumo})
    return noticias


def montar_itens():
    """Junta as notícias de todas as fontes e devolve a lista da aba Info."""
    por_categoria = {"Geopolítica": [], "Política BR": [], "Finanças": [],
                     "Investimentos": [], "Empregos": []}
    vistos = set()  # evita repetir a mesma notícia duas vezes
    fontes_ok = 0

    for nome_fonte, url, categoria, e_financas in FONTES:
        try:
            noticias = baixar_feed(url)
            fontes_ok += 1
        except Exception as erro:
            # Fonte fora do ar: avisa e segue com as outras.
            print(f"AVISO: não consegui ler {nome_fonte} ({url}): {erro}",
                  file=sys.stderr)
            continue
        for noticia in noticias:
            chave = noticia["link"]
            if chave in vistos:
                continue
            vistos.add(chave)
            # Pula resultado de loteria e sorteio (não é notícia de finanças).
            if any(p in noticia["titulo"].lower() for p in IGNORAR_TITULOS):
                continue
            resumo = noticia["resumo"] or "Leia a notícia completa na fonte."
            item = {
                "c": categoria,
                "t": noticia["titulo"],
                "s": resumo,
                "src": noticia["link"],
                "sl": f"Fonte: {nome_fonte}",
            }
            if len(por_categoria[categoria]) < MAX_POR_CATEGORIA:
                por_categoria[categoria].append(item)
            # Só nas fontes de finanças: notícia sobre investir vai também
            # para "Investimentos"; notícia sobre vaga vai para "Empregos".
            if not e_financas:
                continue
            texto_busca = (noticia["titulo"] + " " + resumo).lower()
            if PADRAO_INVESTIMENTO.search(texto_busca):
                if len(por_categoria["Investimentos"]) < MAX_POR_CATEGORIA:
                    copia = dict(item)
                    copia["c"] = "Investimentos"
                    por_categoria["Investimentos"].append(copia)
            if PADRAO_EMPREGO.search(texto_busca):
                if len(por_categoria["Empregos"]) < MAX_POR_CATEGORIA:
                    copia = dict(item)
                    copia["c"] = "Empregos"
                    por_categoria["Empregos"].append(copia)

    if fontes_ok == 0:
        # Nenhuma fonte respondeu: não apaga o arquivo antigo.
        print("ERRO: nenhuma fonte de notícias respondeu. "
              "Mantendo o info.json atual.", file=sys.stderr)
        return None

    itens = []
    for categoria in ("Geopolítica", "Política BR", "Finanças",
                      "Investimentos", "Empregos"):
        itens.extend(por_categoria[categoria])
    if not por_categoria["Empregos"]:
        itens.append(ITEM_EMPREGOS_FIXO)
    itens.extend(ITENS_EVENTOS)
    itens.append(ITEM_TEORIAS)
    return itens


def main():
    agora = datetime.now(FUSO_BRASILIA)
    meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
             "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
    rotulo = (f"{agora.day} de {meses[agora.month - 1]} de {agora.year}, "
              f"{agora.strftime('%H:%M')} (Brasília)")

    itens = montar_itens()
    if itens is None:
        return 0  # sem erro fatal: o site continua com as notícias antigas

    dados_novos = {
        "updated_at": agora.isoformat(),
        "updated_label": rotulo,
        "items": itens,
    }

    # Se só a data mudou e as notícias são as mesmas, não regrava:
    # sem mudança no arquivo, não há commit e não há novo deploy.
    if os.path.exists(INFO_JSON):
        try:
            with open(INFO_JSON, encoding="utf-8") as arquivo:
                dados_antigos = json.load(arquivo)
            if dados_antigos.get("items") == itens:
                print("Sem notícias novas — info.json não mudou.")
                return 0
        except (OSError, ValueError):
            pass  # arquivo antigo quebrado: regrava mesmo assim

    with open(INFO_JSON, "w", encoding="utf-8") as arquivo:
        json.dump(dados_novos, arquivo, ensure_ascii=False, indent=2)
        arquivo.write("\n")
    print(f"info.json atualizado: {len(itens)} itens, {rotulo}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
