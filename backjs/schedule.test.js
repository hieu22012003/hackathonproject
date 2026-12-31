import test from 'node:test';
import assert from 'node:assert/strict';
import { readEvent } from './schedule.js';

const event = {title: ' Toán ',day: '2027-01-04',start: '08:00',end: '09:30',weekly: true};

test('buổi học hợp lệ',() => {
    assert.deepEqual(readEvent(event),{...event,title: 'Toán'});
});

test('từ chối ngày, giờ hoặc tên sai',() => {
    for(const bad of [{title: ' '},{day: '2027-02-30'},{day: 'x'},{start: '24:00'},{end: '08:00'},{title: 'a'.repeat(121)}]){
        assert.ok(readEvent({...event,...bad}).error,JSON.stringify(bad));
    }
    assert.ok(readEvent().error);
});
