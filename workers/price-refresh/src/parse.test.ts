/**
 * Tiny no-dependency tests for the pure parsers. Run: npm run test:parse
 * (No network, no DB — just checks the string-to-number logic.)
 */
import { parseMoney, parseCount, parseRating, parseInStock } from './parse.js';

let pass = 0;
let fail = 0;
function eq(label: string, got: unknown, want: unknown) {
  if (got === want) {
    pass++;
  } else {
    fail++;
    console.error(`FAIL ${label}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
}

// money
eq('money ₹1,234.00', parseMoney('₹1,234.00'), 1234);
eq('money Rs. 2,499', parseMoney('Rs. 2,499'), 2499);
eq('money indian group 1,23,456', parseMoney('₹1,23,456'), 123456);
eq('money empty', parseMoney(''), null);
eq('money junk', parseMoney('Price unavailable'), null);

// counts
eq('count 1,234 ratings', parseCount('1,234 ratings'), 1234);
eq('count 1.2k reviews', parseCount('1.2k reviews'), 1200);
eq('count 2.3K', parseCount('2.3K'), 2300);
eq('count plain', parseCount('12,345'), 12345);

// rating
eq('rating 4.3 out of 5', parseRating('4.3 out of 5'), 4.3);
eq('rating bad >5', parseRating('9.1'), null);
eq('rating plain', parseRating('4'), 4);

// stock
eq('stock default in', parseInStock('Add to cart'), true);
eq('stock out', parseInStock('Currently unavailable'), false);

console.log(`\nparse.test: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);