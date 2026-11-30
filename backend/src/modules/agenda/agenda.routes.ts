import { Router } from 'express';
import * as controller from './agenda.controller.js';

export const agendaRouter = Router();

agendaRouter.get('/clinica', controller.getClinic);
agendaRouter.get('/agenda', controller.getWeek);
agendaRouter.get('/agenda/disponibilidade', controller.getAvailability);
agendaRouter.post('/agendamentos', controller.createAppointment);
agendaRouter.patch('/agendamentos/:id', controller.rescheduleAppointment);
agendaRouter.post('/agendamentos/:id/confirmar', controller.confirmAppointment);
agendaRouter.post('/agendamentos/:id/comparecimento', controller.markAttendance);
agendaRouter.post('/agendamentos/:id/cancelar', controller.cancelAppointment);
