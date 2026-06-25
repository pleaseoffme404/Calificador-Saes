const puppeteer = require('puppeteer');
const readline = require('readline');
const fs = require('fs');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

const randomDelay = async () => {
    const ms = Math.floor(Math.random() * (600 - 200 + 1)) + 200;
    return new Promise(resolve => setTimeout(resolve, ms));
};

const loadComments = () => {
    const data = fs.readFileSync('comentarios.txt', 'utf8');
    const comments = {};
    data.split('\n').forEach(line => {
        const parts = line.split('|');
        if (parts.length === 2) {
            comments[parts[0].trim()] = parts[1].trim();
        }
    });
    return comments;
};

(async () => {
    const comentarios = loadComments();

    const browser = await puppeteer.launch({
        headless: false,
        defaultViewport: null
    });

    const page = await browser.newPage();
    
    page.on('dialog', async dialog => {
        await dialog.accept();
    });

    await page.goto('https://www.saes.cecyt9.ipn.mx/', { waitUntil: 'networkidle2' });

    console.log("Inicia sesion y resuelve el captcha. El script continuara automaticamente al entrar.");
   await page.goto('https://www.saes.cecyt9.ipn.mx/', { waitUntil: 'networkidle2' });

    console.log("Inicia sesion y resuelve el captcha. El script continuara automaticamente al entrar.");
    await page.waitForNavigation({ timeout: 0, waitUntil: 'networkidle2' });

    await page.goto('https://www.saes.cecyt9.ipn.mx/Alumnos/Informacion_semestral/calificaciones_sem.aspx', { waitUntil: 'networkidle2' });

    const btnEvaluar = await page.$('#ctl00_mainCopy_Btn_Evaluar');
    if (btnEvaluar) {
        await Promise.all([
            page.waitForNavigation({ waitUntil: 'networkidle2' }),
            btnEvaluar.click()
        ]);
    }
    while (true) {
        await page.waitForSelector('#ctl00_mainCopy_GV_Profe', { timeout: 10000 }).catch(() => {});
        
        const rows = await page.$$('#ctl00_mainCopy_GV_Profe tr:not(:first-child)');
        if (rows.length === 0) {
            console.log("Evaluaciones terminadas.");
            break;
        }

        let nextLink = null;
        let profesor = "";
        let materia = "";

        for (const row of rows) {
            const link = await row.$eval('td:last-child a:last-child', el => el.href).catch(() => null);
            if (link && link.includes('evaluacion_profesor.aspx')) {
                profesor = await row.$eval('td:nth-child(3)', el => el.innerText.trim());
                materia = await row.$eval('td:nth-child(2)', el => el.innerText.trim());
                nextLink = link;
                break;
            }
        }

        if (!nextLink) {
            console.log("No hay mas profesores por evaluar.");
            break;
        }

        const answer = await question(`Evaluando a ${profesor} (${materia}). Calificacion (1, 2, 3): `);
        const calificacion = ['1', '2', '3'].includes(answer) ? answer : '2';

        await page.goto(nextLink, { waitUntil: 'networkidle2' });

        const selects = await page.$$('select');
        for (const select of selects) {
            const id = await page.evaluate(el => el.id, select);
            if (id === 'ctl00_mainCopy_DG_PregsV2_E3_ctl03_Calificacion') {
                await page.select(`#${id}`, '1');
            } else if (id) {
                await page.select(`#${id}`, calificacion);
            }
            await randomDelay();
        }

        const checkTables = [
            '#ctl00_mainCopy_DG_PregsV2_E2_P1_CheckList',
            '#ctl00_mainCopy_DG_PregsV2_E2_P2_CheckList',
            '#ctl00_mainCopy_DG_PregsV2_E2_P3_CheckList',
            '#ctl00_mainCopy_DG_PregsV2_E4_CheckList',
            '#ctl00_mainCopy_DG_PregsV2_E5_CheckList'
        ];

        for (const tableId of checkTables) {
            const checkboxes = await page.$$(`${tableId} input[type="checkbox"]`);
            if (checkboxes.length > 0) {
                const randIndex = Math.floor(Math.random() * checkboxes.length);
                await checkboxes[randIndex].click();
                await randomDelay();
            }
        }

        const txtComentario = await page.$('#ctl00_mainCopy_txtcomentario');
        if (txtComentario) {
            await txtComentario.type(comentarios[calificacion], { delay: Math.floor(Math.random() * 30) + 10 });
            await randomDelay();
        }

        await Promise.all([
            page.waitForNavigation({ waitUntil: 'networkidle2' }),
            page.click('#ctl00_mainCopy_Aceptar')
        ]);
    }

    await browser.close();
    rl.close();
})();