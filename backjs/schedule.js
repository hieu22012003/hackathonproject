// Lịch học riêng của từng người
import { findEvents,addEvent,deleteEvent } from './main.js';

const MAX_EVENTS = 300;

const isDay = (value) => {
    if(typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
const isTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

// trả về buổi học hợp lệ, hoặc {error}
const readEvent = ({title,day,start,end,weekly} = {}) => {
    const name = typeof title === 'string' ? title.trim() : '';
    if(!name || name.length > 120) return {error: 'Tên buổi học cần từ 1 đến 120 ký tự'};
    if(!isDay(day) || !isTime(start) || !isTime(end)) return {error: 'Ngày hoặc giờ không hợp lệ'};
    if(end <= start) return {error: 'Giờ kết thúc phải sau giờ bắt đầu'};
    return {title: name,day,start,end,weekly: weekly === true};
}

const listEvents = async(req,res) => {
    res.status(200).send(await findEvents(req.user.PersonId));
}

const createEvent = async(req,res) => {
    const event = readEvent(req.body);
    if(event.error) return res.status(400).send(event);
    if((await findEvents(req.user.PersonId)).length >= MAX_EVENTS)
        return res.status(400).send({error: `Mỗi người lưu tối đa ${MAX_EVENTS} buổi học, hãy xoá bớt buổi cũ`});
    res.status(200).send({id: await addEvent(req.user.PersonId,event)});
}

const removeEvent = async(req,res) => {
    const deleted = /^\d{1,9}$/.test(req.params.id) && await deleteEvent(req.params.id,req.user.PersonId);
    if(!deleted) return res.status(404).send({error: 'Không tìm thấy buổi học'});
    res.status(200).send({ok: true});
}

export {readEvent,listEvents,createEvent,removeEvent};
