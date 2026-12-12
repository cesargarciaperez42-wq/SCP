/**
 * Script idempotente para poblar datos iniciales del SCP con contraseñas cifradas con bcrypt.
 * Uso: npm run seed
 */
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db/connection');

async function runSeed() {
  console.log('Iniciando carga de datos base del SCP...');

  // 1. Turnos base (RF-02.1)
  const turnosBase = [
    ['Matutino', '06:00:00', 10],
    ['Vespertino', '14:00:00', 10],
    ['Nocturno', '22:00:00', 15],
  ];
  for (const [tipo, hora, tol] of turnosBase) {
    await pool.query(
      `INSERT INTO turno (tipo, hora_inicio, tolerancia_minutos)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE hora_inicio = VALUES(hora_inicio), tolerancia_minutos = VALUES(tolerancia_minutos)`,
      [tipo, hora, tol]
    );
  }

  const [turnosRows] = await pool.query('SELECT id_turno, tipo FROM turno');
  const turnoMap = Object.fromEntries(turnosRows.map((t) => [t.tipo, t.id_turno]));

  // 2. Empleados y usuarios de prueba por rol (contraseña inicial: Scp2026*)
  const hashDefault = await bcrypt.hash('Scp2026*', 10);

  const empleadosBase = [
    {
      numero_empleado: 'EMP-0001',
      curp: 'HEGP850512MDFR0101',
      nombre: 'Patricia Hernández Gómez',
      fecha_nacimiento: '1985-05-12',
      fecha_ingreso: '2019-01-15',
      departamento: 'Recursos Humanos',
      estado: 'Activo',
      usuario: 'phernandez',
      rol: 'RRHH',
      id_turno: turnoMap.Matutino,
    },
    {
      numero_empleado: 'EMP-0010',
      curp: 'MOCJ880920HDFR0202',
      nombre: 'Javier Morales Cortés',
      fecha_nacimiento: '1988-09-20',
      fecha_ingreso: '2020-06-01',
      departamento: 'Inyección',
      estado: 'Activo',
      usuario: 'jmorales',
      rol: 'SUPERVISOR',
      id_turno: turnoMap.Matutino,
    },
    {
      numero_empleado: 'EMP-1024',
      curp: 'PEGJ900101HMNRN051',
      nombre: 'Juan Pérez Gómez',
      fecha_nacimiento: '1990-01-01',
      fecha_ingreso: '2022-03-14',
      departamento: 'Inyección',
      estado: 'Activo',
      usuario: 'jperez',
      rol: 'EMPLEADO',
      id_turno: turnoMap.Matutino,
    },
    {
      numero_empleado: 'EMP-1045',
      curp: 'TORA930418MMNRN042',
      nombre: 'Ana Torres Ruiz',
      fecha_nacimiento: '1993-04-18',
      fecha_ingreso: '2023-02-10',
      departamento: 'Empaque',
      estado: 'Activo',
      usuario: 'atorres',
      rol: 'EMPLEADO',
      id_turno: turnoMap.Matutino,
    },
    {
      numero_empleado: 'EMP-1051',
      curp: 'RASL910811HMNRN033',
      nombre: 'Luis Ramírez Soto',
      fecha_nacimiento: '1991-08-11',
      fecha_ingreso: '2021-11-05',
      departamento: 'Inyección',
      estado: 'Activo',
      usuario: 'lramirez',
      rol: 'EMPLEADO',
      id_turno: turnoMap.Matutino,
    },
    {
      numero_empleado: 'EMP-1062',
      curp: 'LOCM950225MMNRN064',
      nombre: 'María López Cruz',
      fecha_nacimiento: '1995-02-25',
      fecha_ingreso: '2024-01-20',
      departamento: 'Calidad',
      estado: 'Activo',
      usuario: 'mlopez',
      rol: 'EMPLEADO',
      id_turno: turnoMap.Vespertino,
    },
    {
      numero_empleado: 'EMP-1070',
      curp: 'DINR891130HMNRN075',
      nombre: 'Roberto Díaz Núñez',
      fecha_nacimiento: '1989-11-30',
      fecha_ingreso: '2021-07-01',
      departamento: 'Mantenimiento',
      estado: 'Activo',
      usuario: 'rdiaz',
      rol: 'EMPLEADO',
      id_turno: turnoMap.Nocturno,
    },
    {
      numero_empleado: 'EMP-1090',
      curp: 'MERC940615HMNRN086',
      nombre: 'Carlos Mendoza Ríos',
      fecha_nacimiento: '1994-06-15',
      fecha_ingreso: '2023-09-01',
      departamento: 'Inyección',
      estado: 'Activo',
      usuario: 'cmendoza',
      rol: 'EMPLEADO',
      id_turno: turnoMap.Vespertino,
    },
  ];

  for (const emp of empleadosBase) {
    await pool.query(
      `INSERT INTO empleado
        (numero_empleado, curp, nombre, fecha_nacimiento, fecha_ingreso, departamento, estado, usuario, contrasena_hash, rol, intentos_fallidos, id_turno)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
       ON DUPLICATE KEY UPDATE nombre = VALUES(nombre)`,
      [
        emp.numero_empleado,
        emp.curp,
        emp.nombre,
        emp.fecha_nacimiento,
        emp.fecha_ingreso,
        emp.departamento,
        emp.estado,
        emp.usuario,
        hashDefault,
        emp.rol,
        emp.id_turno,
      ]
    );
  }

  console.log('Seed completado correctamente.');
  console.log('Usuarios de prueba (contraseña: Scp2026*):');
  console.log('  - RR.HH.:     phernandez');
  console.log('  - Supervisor: jmorales (Turno Matutino)');
  console.log('  - Empleado:   jperez');
  await pool.end();
}

runSeed().catch((err) => {
  console.error('Error al ejecutar seed:', err);
  process.exit(1);
});
