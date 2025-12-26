
import { Chess } from 'chess.js';

const c = new Chess();
console.log("Testing e2-e4 with promotion: 'q'");
try {
    const move = c.move({ from: 'e2', to: 'e4', promotion: 'q' });
    console.log("Move successful:", move);
} catch (e) {
    console.log("Move failed:", e.message);
}

const c2 = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
console.log("Testing a7-a8 with promotion: 'q'");
try {
    const move2 = c2.move({ from: 'a7', to: 'a8', promotion: 'q' });
    console.log("Move successful:", move2);
} catch (e) {
    console.log("Move failed:", e.message);
}
