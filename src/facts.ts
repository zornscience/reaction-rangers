// One strange true fact for the substance on a gold card, in English and
// Mexican Spanish. Substances without a fact of their own tell one about an
// element in them, so every fact names what it is about. No drawing and no page.

import { ELEMENTS, type Lang } from './chem.ts';
import { ALL_COMPOUNDS, formulaOf } from './ionic.ts';
import type { WorldId } from './registry.ts';

type Fact = readonly [en: string, es: string];

const ELEMENT: Record<string, Fact> = {
  H: ['Hydrogen is the most common element in the universe. Most of it has been around since the Big Bang.', 'El hidrógeno es el elemento más común del universo. La mayor parte existe desde el Big Bang.'],
  He: ['Helium was discovered in sunlight before anybody found it on Earth.', 'El helio se descubrió en la luz del Sol antes de que alguien lo encontrara en la Tierra.'],
  Li: ['Lithium is a metal so light that it floats on oil.', 'El litio es un metal tan ligero que flota en aceite.'],
  Be: ['X-rays pass almost straight through beryllium, so X-ray machines use it as a window.', 'Los rayos X atraviesan el berilio casi sin problema, así que se usa como ventana en los aparatos de rayos X.'],
  B: ['Boron keeps lab glass from cracking. Borosilicate glass barely expands when it is heated.', 'El boro evita que el vidrio de laboratorio se rompa. El vidrio de borosilicato casi no se expande al calentarse.'],
  C: ['Diamond and pencil graphite are both pure carbon. Only the arrangement of the atoms is different.', 'El diamante y el grafito son carbono puro. Solo cambia el acomodo de los átomos.'],
  N: ['About 78% of every breath you take is nitrogen, and you breathe it right back out.', 'Cerca del 78% del aire que respiras es nitrógeno, y lo exhalas tal como entró.'],
  O: ['Liquid oxygen is pale blue, and a strong magnet can hold it.', 'El oxígeno líquido es azul pálido, y un imán potente puede sostenerlo.'],
  F: ['Fluorine is so reactive that several chemists were hurt or killed trying to isolate it.', 'El flúor es tan reactivo que varios químicos resultaron heridos o murieron al intentar aislarlo.'],
  Ne: ['Only red-orange neon signs glow with plain neon. The other colors need other gases or coated tubes.', 'Solo los letreros rojo anaranjado brillan con puro neón. Los demás colores necesitan otros gases o tubos con recubrimiento.'],
  Na: ['Sodium is a metal soft enough to cut with a butter knife, and it reacts violently with water.', 'El sodio es un metal tan blando que se corta con un cuchillo de mesa, y reacciona con violencia con el agua.'],
  Mg: ['Every green leaf depends on magnesium. One atom of it sits in the middle of each chlorophyll molecule.', 'Toda hoja verde depende del magnesio. Hay un átomo en el centro de cada molécula de clorofila.'],
  Al: ['Aluminum once cost more than gold. Napoleon III is said to have saved the aluminum forks for his best guests.', 'El aluminio llegó a costar más que el oro. Se dice que Napoleón III guardaba los cubiertos de aluminio para sus mejores invitados.'],
  Si: ['The silicon in computer chips starts out as quartz, the same mineral found in most sand.', 'El silicio de los chips de computadora empieza como cuarzo, el mismo mineral que hay en casi toda la arena.'],
  P: ['Phosphorus was discovered in 1669 by an alchemist who boiled down a huge amount of urine. He was looking for gold.', 'Un alquimista descubrió el fósforo en 1669 al hervir una enorme cantidad de orina. Buscaba oro.'],
  S: ['Pure sulfur has almost no smell. The rotten-egg stink comes from hydrogen sulfide.', 'El azufre puro casi no huele. El olor a huevo podrido es del sulfuro de hidrógeno.'],
  Cl: ['Chlorine gas is poisonous. As chloride ions, it is in your food every day.', 'El cloro gaseoso es venenoso. En forma de iones cloruro está en tu comida todos los días.'],
  Ar: ['Argon is almost 1% of the air. Its name comes from the Greek word for lazy.', 'El argón es casi el 1% del aire. Su nombre viene de la palabra griega para perezoso.'],
  K: ['Bananas are very slightly radioactive, because a tiny share of all potassium is.', 'Los plátanos son ligeramente radiactivos, porque una pequeñísima parte de todo el potasio lo es.'],
  Ca: ['About 99% of the calcium in your body is in your bones and teeth.', 'Cerca del 99% del calcio de tu cuerpo está en tus huesos y dientes.'],
  Sc: ['Mendeleev predicted scandium years before anybody found it. He had left a gap for it in his table.', 'Mendeléyev predijo el escandio años antes de que alguien lo encontrara. Le había dejado un hueco en su tabla.'],
  Ti: ['Living bone bonds to titanium, so it is used for dental implants and artificial hips.', 'El hueso vivo se une al titanio, por eso se usa en implantes dentales y prótesis de cadera.'],
  V: ['Vanadium is named after a Norse goddess of beauty, because its compounds come in so many colors.', 'El vanadio lleva el nombre de una diosa nórdica de la belleza, porque sus compuestos tienen muchos colores.'],
  Mn: ['Lumps rich in manganese lie on the deep ocean floor. Most grow only a few millimeters in a million years.', 'En el fondo del océano hay bolas ricas en manganeso. La mayoría crece solo unos milímetros en un millón de años.'],
  Fe: ['The iron in your blood was made by stars that exploded long before the Sun existed.', 'El hierro de tu sangre se formó en estrellas que explotaron mucho antes de que existiera el Sol.'],
  Co: ['Cobalt is named after goblins. German miners blamed kobolds for ore that gave off poisonous fumes.', 'El cobalto lleva el nombre de unos duendes. Los mineros alemanes culpaban a los kobolds de un mineral que soltaba humo venenoso.'],
  Ni: ['Nickel is named after a mischievous spirit. Miners blamed it for ore that looked like copper but held none.', 'El níquel lleva el nombre de un espíritu travieso. Los mineros lo culpaban de un mineral que parecía cobre y no lo era.'],
  Cu: ['An octopus has blue blood, because it carries oxygen with copper instead of iron.', 'El pulpo tiene sangre azul, porque transporta el oxígeno con cobre en lugar de hierro.'],
  Zn: ['A US penny made since 1983 is 97.5% zinc. The copper is only a thin coat.', 'Una moneda de un centavo de Estados Unidos hecha desde 1983 es 97.5% zinc. El cobre es solo una capa delgada.'],
  Ga: ['Gallium melts at about 30 °C, so a piece of it turns liquid in your hand.', 'El galio se funde a unos 30 °C, así que un pedazo se derrite en tu mano.'],
  Ge: ['Infrared light passes through germanium, so thermal cameras use it for their lenses.', 'La luz infrarroja atraviesa el germanio, así que las cámaras térmicas lo usan en sus lentes.'],
  As: ['Arsenic once gave wallpaper a fashionable bright green. It was also poisonous.', 'El arsénico le daba al papel tapiz un verde brillante muy de moda. También era venenoso.'],
  Se: ['Selenium is named after the Moon.', 'El selenio lleva el nombre de la Luna.'],
  Br: ['Only two elements are liquid at room temperature: bromine and mercury.', 'Solo dos elementos son líquidos a temperatura ambiente: el bromo y el mercurio.'],
  Kr: ['From 1960 to 1983, the meter was officially defined by the light of krypton atoms.', 'De 1960 a 1983, el metro se definió oficialmente con la luz de átomos de kriptón.'],
  Rb: ['Rubidium atoms keep the time in clocks aboard GPS satellites.', 'Los átomos de rubidio marcan la hora en relojes a bordo de los satélites GPS.'],
  Sr: ['The red in many fireworks comes from strontium.', 'El rojo de muchos fuegos artificiales viene del estroncio.'],
  Ag: ['Silver reflects visible light better than any other metal.', 'La plata refleja la luz visible mejor que cualquier otro metal.'],
  In: ['The clear layer that senses your finger on most touch screens contains indium.', 'La capa transparente que detecta tu dedo en casi todas las pantallas táctiles contiene indio.'],
  Sn: ['A bar of tin crackles when you bend it. It is called the tin cry.', 'Una barra de estaño cruje al doblarla. Se le llama el grito del estaño.'],
  Sb: ['Antimony was mixed into the metal letters of old printing presses to make them hard and sharp.', 'El antimonio se mezclaba en las letras de metal de las imprentas antiguas para que quedaran duras y nítidas.'],
  Te: ['People who take in even a tiny amount of tellurium can smell of garlic for days.', 'Quien absorbe aunque sea un poco de telurio puede oler a ajo durante días.'],
  I: ['Warm some iodine crystals and you get a purple gas.', 'Si calientas cristales de yodo, obtienes un gas morado.'],
  Xe: ['Some spacecraft run on xenon. Their engines push out charged xenon atoms.', 'Algunas naves espaciales funcionan con xenón. Sus motores expulsan átomos de xenón con carga.'],
  Cs: ['The second is defined by cesium atoms: 9,192,631,770 cycles of the radiation they absorb.', 'El segundo se define con átomos de cesio: 9 192 631 770 ciclos de la radiación que absorben.'],
  Ba: ['The green in many fireworks comes from barium.', 'El verde de muchos fuegos artificiales viene del bario.'],
  Hg: ['Mercury is so dense that a chunk of iron floats on it.', 'El mercurio es tan denso que un trozo de hierro flota en él.'],
  Pb: ['There is no lead in a pencil lead, and there never was. It is graphite and clay.', 'La mina de un lápiz no tiene plomo y nunca lo tuvo. Es grafito con arcilla.'],
};

const ISOTOPE: Record<string, Fact> = {
  '1-2': ['An ice cube made with hydrogen-2 sinks in ordinary water.', 'Un cubo de hielo hecho con hidrógeno-2 se hunde en agua común.'],
  '1-3': ['Hydrogen-3 can keep an exit sign glowing for years without electricity.', 'El hidrógeno-3 puede mantener encendido un letrero de salida durante años sin electricidad.'],
  '6-14': ['Carbon-14 tells the age of things that were once alive. Half of it is gone after about 5,700 years.', 'El carbono-14 dice la edad de cosas que estuvieron vivas. Después de unos 5700 años queda la mitad.'],
};

const COMPOUND: Record<string, Fact> = {
  NaCl: ['Table salt is a metal that can explode in water joined to a poisonous gas. Together they go on your fries.', 'La sal de mesa es un metal que puede explotar en agua unido a un gas venenoso. Juntos van en tus papas.'],
  KCl: ['Potassium chloride tastes salty too, so it is the main part of many salt substitutes.', 'El cloruro de potasio también sabe salado, por eso es la base de muchos sustitutos de sal.'],
  NaF: ['Sodium fluoride is in many toothpastes. Fluoride helps teeth resist acid.', 'El fluoruro de sodio está en muchas pastas de dientes. El fluoruro ayuda a que los dientes resistan el ácido.'],
  SnF2: ['Tin(II) fluoride is in some toothpastes, under its old name, stannous fluoride.', 'El fluoruro de estaño(II) está en algunas pastas de dientes con su nombre antiguo, fluoruro estanoso.'],
  KI: ['A trace of potassium iodide in table salt prevents a disease called goiter.', 'Un poco de yoduro de potasio en la sal de mesa previene una enfermedad llamada bocio.'],
  MgO: ['Burning magnesium turns into magnesium oxide with a light so bright that early photographers used it as a flash.', 'El magnesio, al quemarse, se vuelve óxido de magnesio con una luz tan intensa que los primeros fotógrafos la usaban como flash.'],
  CaO: ['Hot calcium oxide shines so brightly that theaters lit their stages with it. That was the limelight.', 'El óxido de calcio muy caliente brilla tanto que los teatros iluminaban sus escenarios con él.'],
  CaF2: ['Some crystals of calcium fluoride glow under ultraviolet light. Fluorescence is named after this mineral, fluorite.', 'Algunos cristales de fluoruro de calcio brillan con luz ultravioleta. La fluorescencia se llama así por este mineral, la fluorita.'],
  BaSO4: ['Patients drink barium sulfate before some X-rays. It is safe because it barely dissolves.', 'Hay pacientes que beben sulfato de bario antes de una radiografía. Es seguro porque casi no se disuelve.'],
  CaCO3: ['Limestone, marble, eggshells and pearls are all mostly calcium carbonate.', 'La caliza, el mármol, el cascarón de huevo y las perlas son sobre todo carbonato de calcio.'],
  CaSO4: ['The walls of many houses are full of calcium sulfate. With water in its crystals it is called gypsum.', 'Las paredes de muchas casas llevan sulfato de calcio. Con agua en sus cristales se llama yeso.'],
  MgSO4: ['Epsom salt is magnesium sulfate with water in its crystals. Epsom is a town in England.', 'La sal de Epsom es sulfato de magnesio con agua en sus cristales. Epsom es un pueblo de Inglaterra.'],
  NaOH: ['Traditional pretzels get their brown crust from a dip in sodium hydroxide, the base in drain cleaner.', 'Los pretzels tradicionales deben su corteza café a un baño de hidróxido de sodio, la base de los destapacaños.'],
  KOH: ['Potassium hydroxide makes soft or liquid soap. Sodium hydroxide makes the hard bars.', 'Con hidróxido de potasio se hace jabón blando o líquido. Con hidróxido de sodio, las barras duras.'],
  KNO3: ['Potassium nitrate is in gunpowder, and also in toothpaste for sensitive teeth.', 'El nitrato de potasio está en la pólvora y también en la pasta para dientes sensibles.'],
  NaNO3: ['Chile, Peru and Bolivia once went to war over a desert full of sodium nitrate.', 'Chile, Perú y Bolivia fueron a la guerra por un desierto lleno de nitrato de sodio.'],
  NaNO2: ['Sodium nitrite is what keeps ham pink.', 'El nitrito de sodio es lo que mantiene rosado el jamón.'],
  NH4Cl: ['Salty licorice from northern Europe gets its bite from ammonium chloride.', 'El regaliz salado del norte de Europa debe su sabor fuerte al cloruro de amonio.'],
  NH4NO3: ['Dissolving ammonium nitrate takes in so much heat that some instant cold packs use it.', 'El nitrato de amonio absorbe tanto calor al disolverse que se usa en algunas compresas frías instantáneas.'],
  '(NH4)2CO3': ['Smelling salts, the kind that wake people up in old movies, are ammonium carbonate.', 'Las sales aromáticas que despiertan a la gente en las películas antiguas son carbonato de amonio.'],
  Na2CO3: ['Sodium carbonate for making glass used to come from the ashes of seaweed.', 'El carbonato de sodio para hacer vidrio se obtenía antes de las cenizas de algas marinas.'],
  NaC2H3O2: ['Sodium acetate flavors salt and vinegar chips. It also fills hand warmers you can use again and again.', 'El acetato de sodio da sabor a las papas con sal y vinagre. También llena los calentadores de manos reutilizables.'],
  'Mg(OH)2': ['Milk of magnesia is magnesium hydroxide stirred into water. It contains no milk.', 'La leche de magnesia es hidróxido de magnesio mezclado con agua. No contiene leche.'],
  'Ca(OH)2': ['Corn for tortillas is cooked with calcium hydroxide. It loosens the skins and helps the dough hold together.', 'El maíz para tortillas se cuece con hidróxido de calcio, la cal. Suelta la cáscara y ayuda a que la masa no se deshaga.'],
  Al2O3: ['Rubies and sapphires are aluminum oxide with traces of other metals.', 'Los rubíes y los zafiros son óxido de aluminio con rastros de otros metales.'],
  'Ca3(PO4)2': ['Bone china really is made with bone. The ash adds calcium phosphate, which makes the cups strong and white.', 'La porcelana de hueso de verdad lleva hueso. La ceniza aporta fosfato de calcio, que hace las tazas fuertes y blancas.'],
  AgBr: ['Black and white film works because silver bromide turns to dark silver where light has hit it, once it is developed.', 'La película en blanco y negro funciona porque, al revelarla, el bromuro de plata se vuelve plata oscura donde le dio la luz.'],
  AgNO3: ['Silver nitrate stains skin black, and only new skin gets rid of it.', 'El nitrato de plata mancha la piel de negro, y la mancha solo se va cuando la piel se renueva.'],
  Ag2S: ['The black tarnish on old silver spoons is silver sulfide.', 'Lo negro de las cucharas viejas de plata es sulfuro de plata.'],
  ZnO: ['The white stripe on a lifeguard’s nose is zinc oxide. It blocks ultraviolet light.', 'La franja blanca en la nariz de los salvavidas es óxido de zinc. Bloquea la luz ultravioleta.'],
  ZnS: ['Zinc sulfide with a trace of copper keeps glowing after the lights go out.', 'El sulfuro de zinc con un poquito de cobre sigue brillando después de apagar la luz.'],
  Fe2O3: ['Mars looks red because its dust is full of iron oxides, the family that rust belongs to.', 'Marte se ve rojo porque su polvo está lleno de óxidos de hierro, la familia de la herrumbre.'],
  FeS: ['The green ring around the yolk of an overcooked egg is iron(II) sulfide.', 'El anillo verde alrededor de la yema de un huevo demasiado cocido es sulfuro de hierro(II).'],
  FeCl3: ['Iron(III) chloride eats copper, so it is used to etch circuit boards.', 'El cloruro de hierro(III) se come el cobre, por eso se usa para grabar circuitos.'],
  PbI2: ['Mix two clear, colorless solutions and lead(II) iodide appears as bright yellow crystals. It is called golden rain.', 'Mezcla dos soluciones transparentes e incoloras y aparece el yoduro de plomo(II) en cristales amarillos. Se le llama lluvia de oro.'],
  CuSO4: ['Copper(II) sulfate crystals are bright blue. Drive the water out of them and they turn white.', 'Los cristales de sulfato de cobre(II) son azul brillante. Si les quitas el agua, se vuelven blancos.'],
  H2O: ['Ice floats because water expands when it freezes. Most substances do the opposite.', 'El hielo flota porque el agua se expande al congelarse. Casi todas las sustancias hacen lo contrario.'],
  H2O2: ['Bombardier beetles use hydrogen peroxide to spray their enemies with boiling-hot liquid.', 'Los escarabajos bombarderos usan peróxido de hidrógeno para rociar a sus enemigos con un líquido hirviendo.'],
  CO2: ['Dry ice is frozen carbon dioxide. At normal pressure it never melts. It turns straight into gas.', 'El hielo seco es dióxido de carbono congelado. A presión normal nunca se derrite. Pasa directo a gas.'],
  CO: ['Carbon monoxide has no smell and no color. That is why homes need a detector.', 'El monóxido de carbono no tiene olor ni color. Por eso las casas necesitan un detector.'],
  CH4: ['Methane, the main part of natural gas, has no smell. The stink is added so that leaks get noticed.', 'El metano, la parte principal del gas natural, no huele. El mal olor se agrega para notar las fugas.'],
  NH3: ['By some estimates, about half of the nitrogen in your body once passed through an ammonia factory.', 'Según algunos cálculos, cerca de la mitad del nitrógeno de tu cuerpo pasó por una fábrica de amoniaco.'],
  N2O: ['Laughing gas is dinitrogen monoxide. The same gas puffs up whipped cream from a can.', 'El gas de la risa es monóxido de dinitrógeno. El mismo gas esponja la crema batida en lata.'],
  NO: ['Your blood vessels use nitrogen monoxide as a signal to relax.', 'Tus vasos sanguíneos usan el monóxido de nitrógeno como señal para relajarse.'],
  NO2: ['The brown tint in city smog comes from nitrogen dioxide.', 'El tono café del esmog de las ciudades viene del dióxido de nitrógeno.'],
  SO2: ['Sulfur dioxide keeps dried apricots orange. Without it they turn brown.', 'El dióxido de azufre mantiene anaranjados los chabacanos secos. Sin él se ponen cafés.'],
  H2S: ['Your nose can pick up hydrogen sulfide at less than one part per million.', 'Tu nariz puede detectar sulfuro de hidrógeno en menos de una parte por millón.'],
  O3: ['The sharp, clean smell around a thunderstorm is often ozone made by lightning.', 'El olor penetrante y limpio de una tormenta eléctrica suele ser ozono formado por los rayos.'],
  HF: ['Hydrofluoric acid dissolves glass, so it has to be kept in plastic bottles.', 'El ácido fluorhídrico disuelve el vidrio, así que se guarda en botellas de plástico.'],
  HCl: ['Your stomach makes hydrochloric acid. It is strong enough to dissolve some metals.', 'Tu estómago produce ácido clorhídrico. Es tan fuerte que puede disolver algunos metales.'],
  SF6: ['Sulfur hexafluoride is about five times as dense as air, so a boat of foil can float on it.', 'El hexafluoruro de azufre es unas cinco veces más denso que el aire, así que un barquito de aluminio puede flotar en él.'],
  CCl4: ['Fire extinguishers were once filled with carbon tetrachloride, until people learned how toxic it is.', 'Los extintores se llenaban con tetracloruro de carbono, hasta que se supo lo tóxico que es.'],
  CHCl3: ['Queen Victoria was given chloroform when two of her children were born.', 'A la reina Victoria le dieron cloroformo en el nacimiento de dos de sus hijos.'],
  CH2O: ['Formaldehyde drifts through space. Astronomers have found it in clouds between the stars.', 'El formaldehído flota en el espacio. Los astrónomos lo han encontrado en nubes entre las estrellas.'],
  C6H12O6: ['Your brain uses about 120 grams of glucose a day.', 'Tu cerebro usa unos 120 gramos de glucosa al día.'],
  CH3COOH: ['Pure acetic acid, the acid in vinegar, freezes at about 17 °C. Chemists call it glacial.', 'El ácido acético puro, el del vinagre, se congela a unos 17 °C. En química se le llama glacial.'],
  H2CO3: ['Most of the bite of a soda is not the bubbles. It is carbonic acid.', 'La mayor parte del cosquilleo de un refresco no son las burbujas. Es el ácido carbónico.'],
  H3PO4: ['Phosphoric acid gives cola its sharp taste.', 'El ácido fosfórico le da a la cola su sabor ácido.'],
  H2SO4: ['The clouds of Venus are full of sulfuric acid.', 'Las nubes de Venus están llenas de ácido sulfúrico.'],
  HNO3: ['Nitric acid turns skin yellow, because it reacts with the proteins in it.', 'El ácido nítrico pone la piel amarilla, porque reacciona con sus proteínas.'],
};

/** The things tested for pH in Solution Bay. */
const HOUSE: Record<string, Fact> = {
  lemon: ['Lemon juice keeps cut apples from turning brown. Its acid slows the reaction with oxygen.', 'El jugo de limón evita que las manzanas cortadas se pongan cafés. Su ácido frena la reacción con el oxígeno.'],
  vinegar: ['Vinegar starts out as alcohol. Bacteria turn the alcohol into acetic acid.', 'El vinagre empieza como alcohol. Unas bacterias convierten el alcohol en ácido acético.'],
  tomato: ['Tomato sauce cooked in a bare aluminum pan can taste of metal. Its acid dissolves a little of the pan.', 'La salsa de tomate cocida en una olla de aluminio puede saber a metal. Su ácido disuelve un poco de la olla.'],
  coffee: ['Decaf coffee still has a little caffeine in it.', 'El café descafeinado todavía tiene un poco de cafeína.'],
  water: COMPOUND.H2O!,
  saltwater: ['Pure water barely conducts electricity. Stir in some salt and it conducts well.', 'El agua pura casi no conduce la electricidad. Si le disuelves sal, la conduce bien.'],
  sugar: ['Sugar dissolves as whole molecules, not ions. That is why sugar water does not conduct electricity.', 'El azúcar se disuelve en moléculas enteras, no en iones. Por eso el agua con azúcar no conduce la electricidad.'],
  sea: ['All the salt in the oceans, spread over the land, would make a layer more than 150 meters thick.', 'Toda la sal de los océanos, repartida sobre la tierra firme, formaría una capa de más de 150 metros.'],
  bakingSoda: ['Baking soda makes pancakes fluffy by filling them with bubbles of carbon dioxide.', 'El bicarbonato esponja los hot cakes al llenarlos de burbujas de dióxido de carbono.'],
  soap: ['One end of a soap molecule holds on to water and the other end holds on to grease.', 'Un extremo de la molécula de jabón se une al agua y el otro se une a la grasa.'],
  cleaner: ['Ammonia cleaner leaves no streaks on glass, because the ammonia evaporates completely.', 'El limpiador con amoniaco no deja marcas en el vidrio, porque el amoniaco se evapora por completo.'],
  bleach: ['Bleach often leaves the stain where it is. It changes the molecules so that they have no color.', 'El cloro muchas veces deja la mancha en su lugar. Cambia sus moléculas para que no tengan color.'],
};

/** A compound's own fact, or one about the most telling element in it. */
function ofFormula(formula: string): Fact | null {
  if (COMPOUND[formula]) return COMPOUND[formula];
  const parts = [...new Set(formula.match(/[A-Z][a-z]?/g) ?? [])].filter((s) => ELEMENT[s]);
  const symbol = parts.find((s) => !['H', 'C', 'N', 'O'].includes(s)) ?? parts[0];
  return symbol ? ELEMENT[symbol]! : null;
}

const ionic = new Map(ALL_COMPOUNDS.map((c) => [c.id, formulaOf(c).replace(/<[^>]+>/g, '')]));

/** The fact for a card, or null. Reactions on Reaction Ridge tell one about their first product. */
export function factFor(world: WorldId, id: string, lang: Lang): string | null {
  let fact: Fact | null = null;
  if (world === 'atom') {
    const [z, a] = id.split('-');
    fact = ISOTOPE[`${z}-${a}`] ?? ELEMENT[ELEMENTS.find((e) => e.z === Number(z))?.symbol ?? ''] ?? null;
  } else if (world === 'heights') fact = ELEMENT[id] ?? null;
  else if (world === 'harbor') fact = ofFormula(ionic.get(id) ?? '');
  else if (id.includes('>')) fact = ofFormula(id.split('>')[1]!.split('+')[0]!.replace(/^\d+/, '')); // a reaction: its first product
  else if (HOUSE[id]) fact = HOUSE[id];
  else if (world === 'forest' || world === 'mines' || world === 'solutions') fact = /^[A-Z(]/.test(id) ? ofFormula(id) : null;
  return fact && fact[lang === 'es' ? 1 : 0];
}

export const ALL_FACTS: readonly Fact[] = [ELEMENT, ISOTOPE, COMPOUND, HOUSE].flatMap((group) => Object.values(group));
