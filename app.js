import fs from "fs";
import path from "path";
import inquirer from "inquirer";
import chalk from "chalk";

// --CONSTANTES--
const DATA_FILE = path.join(process.cwd(), "tasks.json");
const STATES = ["Pendiente", "En curso", "Terminada", "Cancelada"];
const DIFFICULTIES = ["Fácil", "Medio", "Difícil"];

// --FUNCIONES PURAS--

// crear tarea inmutable
const createTask = (data, existingTasks) => {
  const newTask = Object.freeze({
    id: nextId(existingTasks),
    title: data.title.trim(),
    descripcion: data.descripcion.trim(),
    estado: data.estado || "Pendiente",
    dificultad: data.dificultad || "Fácil",
    vencimiento: data.vencimiento || null,
    creacion: nowISO(),
    ultimaEdicion: null,
    costo: data.costo || null,
  });

  return Object.freeze([...existingTasks, newTask]);
};

// generar id sin mutación
const nextId = (tasks) =>
  String(
    tasks.reduce((max, t) => Math.max(max, Number(t.id || 0)), 0) + 1
  );

// filtrar sin mutar
const filterByState = (tasks, state) =>
  Object.freeze(tasks.filter((t) => t.estado === state));

// buscar sin mutar
const findTask = (tasks, id) => tasks.find((t) => t.id === id);

// generar fecha
const nowISO = () => new Date().toISOString();

// formatear fecha
const formatDateISO = (iso) => {
  if (!iso) return "Sin datos";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "Inválida" : d.toLocaleString();
};

// mostrar resumen
const briefTask = (t, index) =>
  `${String(index + 1).padEnd(3)} ${chalk.bold(t.title)} ${chalk.dim(
    `(${t.estado})`
  )} - ${t.dificultad}`;

// --FUNCIONES IMPURAS--

// garantizar archivo
const ensureDataFile = () => {
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]", "utf8");
};

// cargar tareas
const loadTasks = () => {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const arr = JSON.parse(raw || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
};

// guardar tareas
const saveTasks = (tasks) =>
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2), "utf8");

// mostrar detalles
const showDetails = (t) => {
  console.log(chalk.gray("=".repeat(50)));
  console.log(chalk.bold("Título:"), t.title);
  console.log(chalk.bold("Descripción:"), t.descripcion);
  console.log(chalk.bold("Estado:"), t.estado);
  console.log(chalk.bold("Dificultad:"), t.dificultad);
  console.log(chalk.bold("Vencimiento:"), formatDateISO(t.vencimiento));
  console.log(chalk.bold("Creación:"), formatDateISO(t.creacion));
  console.log(chalk.bold("Última edición:"), formatDateISO(t.ultimaEdicion));
  if (t.costo) console.log(chalk.bold("Costo:"), t.costo);
  console.log(chalk.gray("=".repeat(50)));
};

// --FLUJOS--

const mainMenu = async () => {
  const { opt } = await inquirer.prompt({
    name: "opt",
    type: "list",
    message: "¿Qué deseas hacer?",
    choices: [
      { name: "Ver Mis Tareas", value: "view" },
      { name: "Buscar una Tarea", value: "search" },
      { name: "Agregar una Tarea", value: "add" },
      { name: "Detalles / Editar una Tarea", value: "detail" },
      { name: "Finalizar / Cambiar Estado", value: "finalize" },
      { name: "Salir", value: "exit" },
    ],
  });

  return opt;
};

const viewTasksFlow = async (tasks) => {
  const { f } = await inquirer.prompt({
    name: "f",
    type: "list",
    message: "¿Qué tareas deseas ver?",
    choices: [
      { name: "Todas", value: "all" },
      { name: "Pendientes", value: "Pendiente" },
      { name: "En curso", value: "En curso" },
      { name: "Terminadas", value: "Terminada" },
      { name: "Volver", value: "back" },
    ],
  });

  if (f === "back") return;

  const list = f === "all" ? tasks : filterByState(tasks, f);

  if (list.length === 0) {
    console.log(chalk.yellow("No hay tareas."));
    return;
  }

  const { id } = await inquirer.prompt({
    name: "id",
    type: "list",
    message: "Selecciona una tarea:",
    choices: [
      ...list.map((t, i) => ({ name: briefTask(t, i), value: t.id })),
      { name: "Volver", value: "back" },
    ],
  });

  if (id === "back") return;

  const task = findTask(list, id);
  if (task) showDetails(task);

  await inquirer.prompt({
    name: "ok",
    type: "input",
    message: "Enter para continuar...",
  });
};

const addTaskFlow = async (tasks) => {
  const answers = await inquirer.prompt([
    { name: "title", type: "input", message: "Título:", validate: (v) => v.trim() ? true : "No puede estar vacío." },
    { name: "descripcion", type: "input", message: "Descripción:", default: "" },
    { name: "estado", type: "list", message: "Estado:", choices: STATES },
    { name: "dificultad", type: "list", message: "Dificultad:", choices: DIFFICULTIES },
    { name: "vencimiento", type: "input", message: "Vencimiento (DD-MM-YYYY):", default: "" },
    { name: "costo", type: "input", message: "Costo:", default: "" },
  ]);

  const newTask = createTask(
    {
      title: answers.title,
      descripcion: answers.descripcion,
      estado: answers.estado,
      dificultad: answers.dificultad,
      vencimiento: answers.vencimiento ? new Date(answers.vencimiento).toISOString() : null,
      costo: answers.costo,
    },
    tasks
  );

  saveTasks(newTask);
  console.log(chalk.green("Tarea creada correctamente."));

  return newTask;
};

// --LOOP PRINCIPAL--

const runApp = async () => {
  console.clear();
  console.log(chalk.cyan.bold("ToDo List"));

  let tasks = loadTasks();

  while (true) {
    const opt = await mainMenu();

    switch (opt) {
      case "view":
        await viewTasksFlow(tasks);
        break;

      case "add":
        tasks = await addTaskFlow(tasks);
        break;

      case "exit":
        console.log(chalk.green("Saliendo..."));
        return;

      default:
        console.log(chalk.yellow("Opción no implementada."));
    }
  }
};

runApp();
