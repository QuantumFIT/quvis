// Qubit names, as quedit sends them: `// name q[0] |ψ⟩` comments in the OpenQASM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQasm, qubitText } from '../src/qasm.js';
import { circuitTikz, diagramTikz } from '../src/tikz.js';
import * as O from '../src/order.js';
import { parseSubset } from '../src/entangle.js';
import { MTBDD } from '../src/dd.js';
import * as P from '../src/poly.js';
import { parseState, buildState } from '../src/state.js';
import { simulate } from '../src/sim.js';
import { layoutFrames } from '../src/layout.js';

const SRC = `OPENQASM 2.0;
include "qelib1.inc";
// name q[0] |ψ_1⟩
// name q[2] anc
// name q[1] x^{bad
// name r[0] nowhere
// name q[7] out of range
qreg q[3];
h q[0];
cx q[0], q[2];
`;

test('a name comment names its qubit; one naming nothing, or refused, is passed over', () => {
  const c = parseQasm(SRC);
  assert.equal(c.gates.length, 2);
  assert.deepEqual(c.qubits.map((q) => q.label), ['q[0]', 'q[1]', 'q[2]']);
  assert.deepEqual(c.qubits.map((q) => q.name), ['|ψ_1⟩', undefined, 'anc']);
  assert.deepEqual(c.qubits.map(qubitText), ['|ψ_1⟩', 'q[1]', 'anc']);
  assert.equal(c.qubits[0].tex, '|\\psi_{1}\\rangle');
  assert.deepEqual(c.qubits[0].pieces, [{ text: '|ψ', shift: 0 }, { text: '1', shift: 1 }, { text: '⟩', shift: 0 }]);
});

test('TikZ writes a named qubit by its name, an unnamed one by its register', () => {
  const c = parseQasm(SRC);
  const tikz = circuitTikz(c);
  assert.match(tikz, /\\lstick\{\$\|\\psi_\{1\}\\rangle\$\}/);
  assert.match(tikz, /\\lstick\{\$q_\{1\}\$\}/);
  assert.match(tikz, /\\lstick\{\$\\mathrm\{anc\}\$\}|\\lstick\{\$anc\$\}|\\lstick\{\$\\text\{anc\}\$\}/);
  const dd = new MTBDD(P.Ring, c.nqubits);
  const frames = simulate(dd, buildState(dd, parseState('|000> : 1', c.nqubits).entries), c);
  const layout = layoutFrames(dd, frames, { qubitLabels: c.qubits.map(qubitText), formatValue: (v) => P.format(v, 'exact', {}) });
  const fig = diagramTikz(layout, 1, { qubitLabels: c.qubits.map((q) => q.label), qubitTex: c.qubits.map((q) => q.tex) });
  assert.match(fig, /\{\$\|\\psi_\{1\}\\rangle\$\}/);
  assert.match(fig, /\{\$q_\{1\}\$\}/);
});

test('a name that is a plain word can be typed for its qubit', () => {
  const labels = ['q[0]', 'q[1]', 'q[2]'];
  const aliases = new Map([['anc', 2]]);
  assert.deepEqual(O.parse('anc q[0] 1', 3, labels, aliases), [2, 0, 1]);
  assert.deepEqual(O.parse('ANC, q[0], q[1]', 3, labels, aliases), [2, 0, 1]);
  assert.throws(() => O.parse('foo q[0] 1', 3, labels, aliases), /'foo' is not a qubit/);
  assert.deepEqual(parseSubset('anc q[0]', labels, aliases), { part: [0, 2] });
  // without names, a word is read for its indices as before
  assert.deepEqual(parseSubset('q0 and q[1]', labels), { part: [0, 1] });
});
