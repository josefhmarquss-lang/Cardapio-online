/**
 * Banco de fotos ilustrativas grátis (as mesmas ilustrações do cardápio de
 * demonstração). Escolhe pela palavra-chave no nome/descrição do produto e
 * na categoria. Só cobre itens comuns; o resto fica sem foto.
 */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

type Rule = { re: RegExp; img: string };

// a ordem importa: as mais específicas primeiro
const PIZZA: Rule[] = [
  { re: /romeu|goiabada/, img: "pizza-romeu-julieta" },
  { re: /banana/, img: "pizza-banana-canela" },
  { re: /chocolate|brigadeiro|nutella|morango|prestigio|m&m|doce/, img: "pizza-chocolate-morango" },
  { re: /frango|catupiry|chicken/, img: "pizza-frango-catupiry" },
  { re: /portugues/, img: "pizza-portuguesa" },
  { re: /quatro queijo|4 queijo|tres queijo|3 queijo|queijos/, img: "pizza-quatro-queijos" },
  { re: /pepperoni|peperoni|salame/, img: "pizza-pepperoni" },
  { re: /parma|rucula|presunto cru/, img: "pizza-parma-rucula" },
  { re: /caipira|milho|bacon/, img: "pizza-caipira" },
  { re: /funghi|cogumelo|champignon/, img: "pizza-funghi" },
  { re: /margherita|marguerita|margarita|manjericao/, img: "pizza-margherita" },
  { re: /calabres|baiana|toscana|lombo/, img: "pizza-calabresa" },
  { re: /mussarela|mucarela|muzzarela|mozzarela|queijo/, img: "pizza-mucarela" },
];

const DRINK: Rule[] = [
  { re: /agua/, img: "bebida-agua" },
  { re: /suco|natural|laranja|limonada/, img: "bebida-suco" },
  { re: /2\s?l|2 litros|1[.,]5\s?l|1\s?l\b|litro|garrafa|pet/, img: "bebida-2l" },
  { re: /lata|350|refri|coca|guarana|fanta|sprite|soda|pepsi|kuat|cerveja/, img: "bebida-lata" },
];

const DESSERT: Rule[] = [
  { re: /pudim/, img: "sobremesa-pudim" },
  { re: /brownie/, img: "sobremesa-brownie" },
  { re: /petit|gateau|bolo|torta|sorvete/, img: "sobremesa-petit-gateau" },
];

const pick = (rules: Rule[], s: string) => rules.find((r) => r.re.test(s))?.img;

export function stockPhotoFor(name: string, description: string, category: string): string | null {
  const n = norm(name);
  const all = `${n} ${norm(description)}`;
  const cat = norm(category);
  let img: string | undefined;
  if (/pizza|broto|esfiha/.test(cat) || /\bpizza/.test(n)) {
    img = pick(PIZZA, n) ?? pick(PIZZA, all) ?? (/doce/.test(cat) ? "pizza-chocolate-morango" : "pizza-mucarela");
  } else if (/bebida|refri|drink|suco/.test(cat)) {
    img = pick(DRINK, all);
  } else if (/sobremesa|doce/.test(cat)) {
    img = pick(DESSERT, all);
  } else {
    img = pick(DRINK, n) ?? pick(DESSERT, n);
  }
  return img ? `/demo/${img}.svg` : null;
}
