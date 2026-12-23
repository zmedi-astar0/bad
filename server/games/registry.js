// سجل الألعاب: لإضافة لعبة جديدة أنشئ وحدة في هذا المجلد ثم سجّلها هنا
// (وأضف ملف الواجهة المقابل في public/js/games/ وسجّله في public/js/games/index.js).
import collabDraw from './collabDraw.js';
import drawGuess from './drawGuess.js';
import drawChallenge from './drawChallenge.js';
import quiz from './quiz.js';
import whoKnows from './whoKnows.js';
import guessWord from './guessWord.js';
import memory from './memory.js';
import trueFalse from './trueFalse.js';
import completeSentence from './completeSentence.js';
import rps from './rps.js';
import tictactoe from './tictactoe.js';
import numberChallenge from './numberChallenge.js';
import typing from './typing.js';
import carRace from './carRace.js';
import snake from './snake.js';
import hockey from './hockey.js';
import obstacleRace from './obstacleRace.js';

export const registry = Object.fromEntries(
  [collabDraw, drawGuess, drawChallenge, quiz, whoKnows, guessWord, memory, trueFalse, completeSentence, rps, tictactoe, numberChallenge, typing, carRace, snake, hockey, obstacleRace].map((m) => [m.key, m]),
);
