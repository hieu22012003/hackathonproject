import test from 'node:test';
import assert from 'node:assert/strict';
import { isCorrect } from '../frontjs/scoring.js';
import { readResult,isValidQuestion } from './quiz.js';
import { plainMath } from './ai.js';

const make = (...flags) => flags.map((correct,i) => ({text: `Đáp án ${i}`,correct}));

test('chọn một',() => {
    const answers = make(false,true,false,false);
    assert.equal(isCorrect('Multiple Choice',answers,[1]),true);
    assert.equal(isCorrect('Multiple Choice',answers,[0]),false);
    assert.equal(isCorrect('Multiple Choice',answers,[]),false);
});

test('chọn nhiều phải đủ và không thừa',() => {
    const answers = make(true,false,true,false);
    assert.equal(isCorrect('Multiple Response',answers,[2,0]),true);
    assert.equal(isCorrect('Multiple Response',answers,[0]),false);
    assert.equal(isCorrect('Multiple Response',answers,[0,1,2]),false);
});

test('đúng sai phải đúng mọi ý, bỏ trống là sai',() => {
    const answers = make(true,false,false,true);
    assert.equal(isCorrect('True or False',answers,[true,false,false,true]),true);
    assert.equal(isCorrect('True or False',answers,[true,null,false,true]),false);
});

test('đề phải đúng luật của dạng bài',() => {
    const item = (...flags) => ({question: 'Câu hỏi?',answers: make(...flags)});
    assert.equal(isValidQuestion('Multiple Choice',item(true,false,false,false)),true);
    assert.equal(isValidQuestion('Multiple Choice',item(true,true,false,false)),false);
    assert.equal(isValidQuestion('Multiple Response',item(true,false,false,false)),false);
    assert.equal(isValidQuestion('True or False',item(false,false,false,false)),true);
    assert.equal(isValidQuestion('Multiple Choice',item(true,false)),false);
});

test('server tự tính điểm và từ chối bài làm sai cấu trúc',() => {
    const quiz = {type: 'Multiple Choice',subject: 'Toán',class: 'Lớp 9',questions: [
        {question: 'A?',answers: make(true,false,false,false)},
        {question: 'B?',answers: make(false,true,false,false)}
    ]};
    assert.equal(readResult({quiz,topic: 'x',selected: [[0],[0]]}).correct,1);
    assert.equal(readResult({quiz,selected: [[0]]}),null);
    assert.equal(readResult({quiz,selected: [[0],[9]]}),null);
    assert.equal(readResult({quiz: {...quiz,type: 'toString'},selected: [[0],[1]]}),null);
    assert.equal(readResult(),null);
});

test('đổi công thức LaTeX sang chữ thường, giữ nguyên số tiền',() => {
    assert.equal(plainMath('Có $ax^2 + bx + c = 0$ với $a$ khác 0'),'Có ax² + bx + c = 0 với a khác 0');
    assert.equal(plainMath('$\\Delta = b^{2} - 4ac$'),'Δ = b² - 4ac');
    assert.equal(plainMath('$x = \\frac{1}{2}$, $\\sqrt{2} \\neq 1$'),'x = (1)/(2), √(2) ≠ 1');
    assert.equal(plainMath('Giá từ $5 đến $10'),'Giá từ $5 đến $10');
});
