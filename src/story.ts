// The main story: how it began, what happens as worlds are restored, the scene
// before and after each machine, and the ending. Every scene is at most four
// lines, can be skipped with one press and teaches nothing a stage needs.
// Each world's own opening is in that world's words.

import type { Lang } from './chem.ts';

const MILESTONES = ['two', 'four', 'six', 'nine'] as const;
export type MilestoneId = (typeof MILESTONES)[number];
const BOSSES = ['atom', 'heights', 'harbor', 'ridge', 'forest', 'spark', 'mines', 'solutions', 'volcano', 'final'] as const;
type Boss = (typeof BOSSES)[number];
export type SceneId = 'opening' | MilestoneId | `boss-${Boss}` | `close-${Boss}`;

/** Every scene the save can remember, in the order of the story so far. `close-final` is the ending. */
export const SCENES: readonly SceneId[] = ['opening', ...BOSSES.flatMap((b) => [`boss-${b}`, `close-${b}`] as const), ...MILESTONES];

const AT: Record<MilestoneId, number> = { two: 2, four: 4, six: 6, nine: 9 };
/** The scenes earned by restoring this many worlds, the newest last. */
export const milestones = (restored: number): MilestoneId[] => MILESTONES.filter((m) => restored >= AT[m]);

/** Who speaks: Mr. Zorn, Louie or the Gremlin. */
export type Speaker = 'z' | 'l' | 'g';
export type Line = readonly [Speaker, string];
export interface Scene {
  title: string;
  lines: readonly Line[];
}

const en: Record<SceneId | 'atom', Scene> = {
  opening: {
    title: 'The Great Table',
    lines: [
      ['g', 'Every element in its place? How dull. Let’s give this table one good shake!'],
      ['z', 'The Great Table! The pieces have landed in nine different worlds.'],
      ['l', 'Woof! (Louie already has the trail.)'],
      ['z', 'I’ll get the map. Reaction Rangers, let’s bring them home.'],
    ],
  },
  atom: {
    title: 'Atom City',
    lines: [
      ['z', 'Forty-two signs, and not one is lit. What happened, Louie?'],
      ['l', 'Woof! (Drops a broken sign at his feet.)'],
      ['z', 'The particles are mixed up. We rebuild the atoms, one proton at a time.'],
      ['g', 'Go ahead. I’ll be here all night.'],
    ],
  },
  two: {
    title: 'A note on the door',
    lines: [
      ['l', 'Woof! (Brings a crumpled note.)'],
      ['g', '“You fix it, I wait. Things spread out on their own.”'],
      ['z', 'He has a point, Louie. But waiting never built anything.'],
      ['z', 'Two worlds are back. On to the next one.'],
    ],
  },
  four: {
    title: 'A loose bolt',
    lines: [
      ['l', 'Woof! (Sniffs a place you already repaired and finds a loose bolt.)'],
      ['z', 'Did the Gremlin come back? No. It just wore down, the way things do.'],
      ['z', 'Order lasts only while someone does the work. So we’ll come back for tune-ups.'],
      ['l', 'Woof! (Louie will wait beside any stage that needs one.)'],
    ],
  },
  six: {
    title: 'The Gremlin explains',
    lines: [
      ['g', 'May I tell you something? I never planned all this.'],
      ['g', 'I shook the Table once. Once! Then it kept getting worse by itself.'],
      ['z', 'And you didn’t know how to stop it.'],
      ['l', 'Woof. (Sits down next to him.)'],
    ],
  },
  nine: {
    title: 'Back to the Great Table',
    lines: [
      ['z', 'All nine worlds are restored. That leaves the Table itself.'],
      ['g', 'It’s still shaking. I hold on to it, and that only makes it worse!'],
      ['z', 'Then hold the lamp instead. We have some work to do.'],
      ['l', 'Woof! (Runs ahead to the Table.)'],
    ],
  },
  'boss-atom': {
    title: 'The Miscounter',
    lines: [
      ['z', 'So this is what’s wrong with the signs. A counting machine that can’t count.'],
      ['g', 'It gives a different answer every time. Isn’t that more interesting?'],
      ['l', 'Woof! (Paws at a loose number.)'],
    ],
  },
  'close-atom': {
    title: 'Lights on',
    lines: [
      ['z', 'Listen to that hum. The signs are coming back on.'],
      ['l', 'Woof! (Chases a neon reflection.)'],
      ['g', 'Enjoy it. Every bulb burns out in the end.'],
      ['z', 'Then we’ll change the bulb.'],
    ],
  },
  'boss-heights': {
    title: 'The Elevator Jammer',
    lines: [
      ['z', 'The elevator is stuck between two levels, and nothing can live between levels.'],
      ['g', 'I pushed every button at once. I wanted to see what would happen.'],
      ['l', 'Woof! (Looks up the shaft.)'],
    ],
  },
  'close-heights': {
    title: 'Everyone upstairs',
    lines: [
      ['z', 'There it goes. Every electron has a room again.'],
      ['l', 'Woof! (Rides up to the top floor and back.)'],
      ['g', 'So quiet. So tidy. I give it a week.'],
    ],
  },
  'boss-harbor': {
    title: 'The Lopsided Crane',
    lines: [
      ['z', 'All the positive cargo is on one side. No wonder it leans.'],
      ['g', 'I like the angle. It gives the dock some character.'],
      ['l', 'Woof! (Steps out from under the hook.)'],
    ],
  },
  'close-harbor': {
    title: 'Ships away',
    lines: [
      ['z', 'Balanced to zero. The ships can sail tonight.'],
      ['l', 'Woof! (Barks at the horn of a ship.)'],
      ['g', 'Zero. So much work to end up with nothing!'],
      ['z', 'That’s the best kind of nothing.'],
    ],
  },
  'boss-ridge': {
    title: 'The Runaway Engine',
    lines: [
      ['z', 'No driver, no brakes, and more smoke going out than coal going in.'],
      ['g', 'That can’t be right, can it? I may have lost count of a few atoms.'],
      ['l', 'Woof! (Runs along beside it.)'],
    ],
  },
  'close-ridge': {
    title: 'On time',
    lines: [
      ['z', 'Same atoms in, same atoms out. Now it runs like a train.'],
      ['l', 'Woof! (Rides in the front.)'],
      ['g', 'You mended every bridge? I was going to call that one art.'],
    ],
  },
  'boss-forest': {
    title: 'The Tangler',
    lines: [
      ['z', 'It’s tying the branches in knots. No molecule grows like that.'],
      ['g', 'I taught it to garden. It has a very free style.'],
      ['l', 'Woof! (Has a twig stuck in one ear.)'],
    ],
  },
  'close-forest': {
    title: 'Room to grow',
    lines: [
      ['z', 'Give each electron pair its space, and the whole tree finds its shape.'],
      ['l', 'Woof! (Picks a favorite tree.)'],
      ['g', 'It is a little pretty. Don’t tell anyone I said that.'],
    ],
  },
  'boss-spark': {
    title: 'The Short Circuit',
    lines: [
      ['z', 'The electrons are jumping straight across. None of them reach the lamps.'],
      ['g', 'It’s a shortcut! I thought everybody liked shortcuts.'],
      ['l', 'Woof! (Keeps well back.)'],
    ],
  },
  'close-spark': {
    title: 'Steady light',
    lines: [
      ['z', 'What one atom loses, another one gains. The whole town has light.'],
      ['l', 'Woof! (Louie’s fur finally lies flat.)'],
      ['g', 'I miss the flickering already.'],
    ],
  },
  'boss-mines': {
    title: 'The Broken Scale',
    lines: [
      ['z', 'It says this pebble weighs more than the cart it came in.'],
      ['g', 'Grams, moles, I just let the needle point wherever it feels happy.'],
      ['l', 'Woof! (Sits on the scale. The needle spins.)'],
    ],
  },
  'close-mines': {
    title: 'Every cart counted',
    lines: [
      ['z', 'Now every cart has a number and a unit. Never one without the other.'],
      ['l', 'Woof! (Has dug up a crystal.)'],
      ['g', 'You counted 602 sextillion of them? Don’t you people sleep?'],
    ],
  },
  'boss-solutions': {
    title: 'The Murk',
    lines: [
      ['z', 'This pump mixes every pool into one. You can’t see the bottom of it.'],
      ['g', 'Mixing is easy! Unmixing is the hard part. I never got to that part.'],
      ['l', 'Woof! (Shakes water over everyone.)'],
    ],
  },
  'close-solutions': {
    title: 'Clear water',
    lines: [
      ['z', 'Clear to the bottom, and the lighthouse is shining again.'],
      ['l', 'Woof! (Jumps into the pool.)'],
      ['g', 'I will admit it. I can see my own feet. I had wondered about those.'],
    ],
  },
  'boss-volcano': {
    title: 'The Overheater',
    lines: [
      ['z', 'All of its heat is going the wrong way. How long has it been like this?'],
      ['g', 'It’s my own heater. It was the first thing that broke.'],
      ['l', 'Woof! (Looks from the heater to the Gremlin.)'],
      ['z', 'Then let’s fix your place too.'],
    ],
  },
  'close-volcano': {
    title: 'A warm workshop',
    lines: [
      ['g', 'It’s warm in here. It’s the right kind of warm!'],
      ['z', 'You could have asked for help.'],
      ['g', 'I thought everything just falls apart, so why bother?'],
      ['l', 'Woof! (Falls asleep by the heater.)'],
    ],
  },
  'boss-final': {
    title: 'The Great Table',
    lines: [
      ['z', 'Two questions from every world. That’s everything we’ve learned.'],
      ['g', 'I can’t stop the shaking. It isn’t me. It’s just how things go!'],
      ['z', 'I know. That’s why we do the work.'],
      ['l', 'Woof!'],
    ],
  },
  'close-final': {
    title: 'The Table is whole',
    lines: [
      ['g', 'So this is the end of me? No more entropy?'],
      ['z', 'There’s no ending entropy. Even this repair spread some heat around. But work can still build order, one place at a time.'],
      ['l', 'Woof! (Rolls a ball over to the Gremlin.)'],
      ['z', 'You always know what falls apart first. Want a job? Show us what needs repair next.'],
    ],
  },
};

const es: Record<SceneId | 'atom', Scene> = {
  opening: {
    title: 'La Gran Tabla',
    lines: [
      ['g', '¿Cada elemento en su lugar? Qué aburrido. ¡Vamos a darle una buena sacudida a esta tabla!'],
      ['z', '¡La Gran Tabla! Las piezas cayeron en nueve mundos distintos.'],
      ['l', '¡Guau! (Louie ya encontró el rastro.)'],
      ['z', 'Voy por el mapa. Reaction Rangers, vamos a traerlas a casa.'],
    ],
  },
  atom: {
    title: 'Ciudad Atómica',
    lines: [
      ['z', 'Cuarenta y dos letreros y ninguno está encendido. ¿Qué pasó, Louie?'],
      ['l', '¡Guau! (Deja un letrero roto a sus pies.)'],
      ['z', 'Las partículas están revueltas. Reconstruimos los átomos, un protón a la vez.'],
      ['g', 'Adelante. Tengo toda la noche.'],
    ],
  },
  two: {
    title: 'Una nota en la puerta',
    lines: [
      ['l', '¡Guau! (Trae una nota arrugada.)'],
      ['g', '“Tú lo arreglas, yo espero. Las cosas se dispersan solas.”'],
      ['z', 'Tiene algo de razón, Louie. Pero esperar nunca construyó nada.'],
      ['z', 'Ya recuperamos dos mundos. Vamos por el siguiente.'],
    ],
  },
  four: {
    title: 'Un tornillo flojo',
    lines: [
      ['l', '¡Guau! (Olfatea un lugar que ya reparaste y encuentra un tornillo flojo.)'],
      ['z', '¿Volvió el Gremlin? No. Solo se desgastó, como pasa con todo.'],
      ['z', 'El orden dura solo mientras alguien hace el trabajo. Así que volveremos a dar mantenimiento.'],
      ['l', '¡Guau! (Louie esperará junto a cada etapa que lo necesite.)'],
    ],
  },
  six: {
    title: 'El Gremlin se explica',
    lines: [
      ['g', '¿Puedo decirte algo? Yo nunca planeé todo esto.'],
      ['g', 'Sacudí la Tabla una vez. ¡Una! Luego siguió empeorando sola.'],
      ['z', 'Y no sabías cómo detenerlo.'],
      ['l', 'Guau. (Se sienta a su lado.)'],
    ],
  },
  nine: {
    title: 'De vuelta a la Gran Tabla',
    lines: [
      ['z', 'Los nueve mundos están restaurados. Falta la Tabla misma.'],
      ['g', 'Sigue temblando. ¡La sujeto y solo empeora!'],
      ['z', 'Entonces mejor sujeta la lámpara. Tenemos trabajo.'],
      ['l', '¡Guau! (Corre hacia la Tabla.)'],
    ],
  },
  'boss-atom': {
    title: 'El Cuentamal',
    lines: [
      ['z', 'Así que esto les pasa a los letreros. Una máquina de contar que no sabe contar.'],
      ['g', 'Cada vez da una respuesta distinta. ¿No es más interesante?'],
      ['l', '¡Guau! (Toca con la pata un número flojo.)'],
    ],
  },
  'close-atom': {
    title: 'Se hizo la luz',
    lines: [
      ['z', 'Escucha ese zumbido. Los letreros se están encendiendo.'],
      ['l', '¡Guau! (Persigue un reflejo de neón.)'],
      ['g', 'Disfrútalo. Todos los focos se funden algún día.'],
      ['z', 'Entonces cambiaremos el foco.'],
    ],
  },
  'boss-heights': {
    title: 'El Trabaelevadores',
    lines: [
      ['z', 'El elevador está atorado entre dos niveles, y nada puede vivir entre niveles.'],
      ['g', 'Apreté todos los botones a la vez. Quería ver qué pasaba.'],
      ['l', '¡Guau! (Mira hacia arriba por el hueco.)'],
    ],
  },
  'close-heights': {
    title: 'Todos arriba',
    lines: [
      ['z', 'Ahí va. Cada electrón tiene cuarto otra vez.'],
      ['l', '¡Guau! (Sube hasta el último piso y baja.)'],
      ['g', 'Qué silencio. Qué orden. Le doy una semana.'],
    ],
  },
  'boss-harbor': {
    title: 'La Grúa Chueca',
    lines: [
      ['z', 'Toda la carga positiva está de un solo lado. Con razón se inclina.'],
      ['g', 'Me gusta el ángulo. Le da personalidad al muelle.'],
      ['l', '¡Guau! (Se quita de debajo del gancho.)'],
    ],
  },
  'close-harbor': {
    title: 'Zarpan los barcos',
    lines: [
      ['z', 'Balanceada en cero. Los barcos pueden zarpar esta noche.'],
      ['l', '¡Guau! (Le ladra a la sirena de un barco.)'],
      ['g', 'Cero. ¡Tanto trabajo para terminar con nada!'],
      ['z', 'Es la mejor clase de nada.'],
    ],
  },
  'boss-ridge': {
    title: 'La Locomotora Desbocada',
    lines: [
      ['z', 'Sin maquinista, sin frenos, y sale más humo que el carbón que entra.'],
      ['g', 'Eso no puede estar bien, ¿verdad? Quizá perdí la cuenta de unos átomos.'],
      ['l', '¡Guau! (Corre a su lado.)'],
    ],
  },
  'close-ridge': {
    title: 'A tiempo',
    lines: [
      ['z', 'Los mismos átomos entran y salen. Ahora sí va sobre rieles.'],
      ['l', '¡Guau! (Viaja hasta adelante.)'],
      ['g', '¿Reparaste todos los puentes? A ese ya le iba a llamar arte.'],
    ],
  },
  'boss-forest': {
    title: 'El Enredador',
    lines: [
      ['z', 'Está haciendo nudos con las ramas. Ninguna molécula crece así.'],
      ['g', 'Le enseñé jardinería. Tiene un estilo muy libre.'],
      ['l', '¡Guau! (Trae una ramita atorada en la oreja.)'],
    ],
  },
  'close-forest': {
    title: 'Espacio para crecer',
    lines: [
      ['z', 'Dale espacio a cada par de electrones y todo el árbol encuentra su forma.'],
      ['l', '¡Guau! (Escoge su árbol favorito.)'],
      ['g', 'Se ve un poco bonito. No le digas a nadie que lo dije.'],
    ],
  },
  'boss-spark': {
    title: 'El Cortocircuito',
    lines: [
      ['z', 'Los electrones saltan directo al otro lado. Ninguno llega a las lámparas.'],
      ['g', '¡Es un atajo! Pensé que a todos les gustaban los atajos.'],
      ['l', '¡Guau! (Se queda bien lejos.)'],
    ],
  },
  'close-spark': {
    title: 'Luz constante',
    lines: [
      ['z', 'Lo que un átomo pierde, otro lo gana. Todo el pueblo tiene luz.'],
      ['l', '¡Guau! (Por fin se le acomoda el pelo a Louie.)'],
      ['g', 'Ya extraño los parpadeos.'],
    ],
  },
  'boss-mines': {
    title: 'La Báscula Rota',
    lines: [
      ['z', 'Dice que esta piedrita pesa más que la vagoneta en la que venía.'],
      ['g', 'Gramos, moles, yo dejo que la aguja apunte a donde se sienta feliz.'],
      ['l', '¡Guau! (Se sienta en la báscula. La aguja da vueltas.)'],
    ],
  },
  'close-mines': {
    title: 'Vagonetas contadas',
    lines: [
      ['z', 'Ahora cada vagoneta tiene un número y una unidad. Nunca uno sin la otra.'],
      ['l', '¡Guau! (Desenterró un cristal.)'],
      ['g', '¿Contaron 602 mil trillones? ¿Ustedes no duermen?'],
    ],
  },
  'boss-solutions': {
    title: 'La Turbia',
    lines: [
      ['z', 'Esta bomba mezcla todas las pozas en una. No se ve el fondo.'],
      ['g', '¡Mezclar es fácil! Separar es lo difícil. Nunca llegué a esa parte.'],
      ['l', '¡Guau! (Se sacude y salpica a todos.)'],
    ],
  },
  'close-solutions': {
    title: 'Agua clara',
    lines: [
      ['z', 'Se ve hasta el fondo, y el faro brilla otra vez.'],
      ['l', '¡Guau! (Salta a la poza.)'],
      ['g', 'Lo admito. Puedo ver mis pies. Ya me preguntaba cómo eran.'],
    ],
  },
  'boss-volcano': {
    title: 'La Sobrecalentadora',
    lines: [
      ['z', 'Todo su calor va en sentido contrario. ¿Desde cuándo está así?'],
      ['g', 'Es mi propio calentador. Fue lo primero que se descompuso.'],
      ['l', '¡Guau! (Mira el calentador y luego al Gremlin.)'],
      ['z', 'Entonces vamos a arreglar tu casa también.'],
    ],
  },
  'close-volcano': {
    title: 'Un taller calientito',
    lines: [
      ['g', 'Aquí está calientito. ¡Como debe ser!'],
      ['z', 'Podías haber pedido ayuda.'],
      ['g', 'Pensé que todo se descompone, así que ¿para qué molestarse?'],
      ['l', '¡Guau! (Se duerme junto al calentador.)'],
    ],
  },
  'boss-final': {
    title: 'La Gran Tabla',
    lines: [
      ['z', 'Dos preguntas de cada mundo. Es todo lo que aprendimos.'],
      ['g', 'No puedo detener el temblor. No soy yo. ¡Así son las cosas!'],
      ['z', 'Lo sé. Por eso hacemos el trabajo.'],
      ['l', '¡Guau!'],
    ],
  },
  'close-final': {
    title: 'La Tabla está completa',
    lines: [
      ['g', '¿Entonces este es mi fin? ¿Ya no habrá entropía?'],
      ['z', 'La entropía no se acaba. Hasta esta reparación dispersó algo de calor. Pero con trabajo se puede crear orden, un lugar a la vez.'],
      ['l', '¡Guau! (Le rueda una pelota al Gremlin.)'],
      ['z', 'Tú siempre sabes qué se descompone primero. ¿Quieres un trabajo? Muéstranos qué hay que reparar después.'],
    ],
  },
};

export const STORY: Record<Lang, Record<SceneId | 'atom', Scene>> = { en, es };

/** The name of a machine: the title of the scene before it. */
export const bossName = (boss: Boss, lang: Lang): string => STORY[lang][`boss-${boss}`].title;
