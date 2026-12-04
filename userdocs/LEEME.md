# Hierro y cristal (Glass & Iron): estación de diseño de elementos magnéticos para amplificadores a válvula

Herramienta de diseño para amplificadores a válvula: punto de trabajo y recta de carga, etapa excitadora,
transformadores de salida y de alimentación. Autor: Leandro Cargnelutti (leandrocarg92pr@gmail.com).

## Qué hay en esta carpeta

| Elemento | Qué es |
|---|---|
| `Glass and Iron.html` | La app, en un solo archivo |
| `Manual de usuario.html` | El manual en español, con las referencias (también dentro de la app: **Manual**) |
| `User manual.html` | El manual en inglés |
| `README.md` | Esta guía en inglés |
| `Tube library/tube-library.json` | 276 modelos de válvulas en un archivo, para importar en la app |
| `Tube library/single files/` | Las mismas válvulas, una por archivo |
| `LICENSE.txt` | Licencia y créditos |

## Para empezar

1. Descarga la carpeta completa y guárdala en tu computadora. (En GitHub: botón verde **Code**, **Download ZIP**, descomprimir.)
2. Abre `Glass and Iron.html` con doble clic en tu navegador. No hay que instalar nada. Sin internet usa las fuentes del sistema.
3. La app abre en un diseño clásico (6V6GT push-pull, unos 15 W). Hay más en **Notas y archivos**.
4. Idioma: pulsa **Ajustes** (en inglés, **Settings**), abre **Pantalla** y elige el idioma.

## Cargar la biblioteca de válvulas

1. Abre la pestaña **Biblioteca de válvulas**.
2. Pulsa **Importar archivos de válvula o SPICE** y elige `Tube library/tube-library.json`.
3. Confirma con el botón que agrega las 276 (o desmarca antes las que no quieras).

Las notas de cada válvula terminan con la línea de copyright o de crédito de su autor. Consérvala si compartes válvulas.

La biblioteca queda guardada en el navegador. Si borras los datos del sitio, se pierde.

## Revisa los valores máximos de las válvulas

Los archivos SPICE no traen valores máximos. La mayoría de los máximos y datos de filamento vienen de TDSL y de hojas
de datos, pero **113 de las 276 válvulas todavía llevan un valor provisorio de 10 W** de disipación de placa (las notas
de la válvula dicen "placeholder"). Toma los máximos de la hoja de datos antes de confiar en cualquier diagnóstico.
Verifica también las demás.

## Guardar el trabajo

En **Notas y archivos**: **Guardar archivo de sesión** descarga todos los diseños y ajustes; **Abrir archivo de sesión** los recupera.
La biblioteca de válvulas no va dentro de la sesión; expórtala desde su pestaña.

## Seguridad

Los amplificadores a válvula usan tensiones que pueden matar, y los capacitores quedan cargados al apagar.
La app es una ayuda de diseño, sin garantía. Verifica cada diseño antes de construirlo o energizarlo.
