# Hace la imagen chica de cada mesa para la Tienda y la Colección (la mesa se ve en 3D con CSS).
# Toma web/jugar/img/mesa_tN.jpg (vertical), la acuesta (horizontal) y la guarda como vista_mesa_tN.jpg de 480x270.
# Uso: python3 herramientas/vista_mesa.py            (todas)
#      python3 herramientas/vista_mesa.py 15          (solo la mesa 15)
# Después de agregar una mesa nueva hay que correrlo y subir el CACHE de sw.js.
import sys,glob,os,re
from PIL import Image
base=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web','jugar','img')
nums=sys.argv[1:] or [re.findall(r'mesa_t(\d+)\.jpg',f)[0] for f in glob.glob(os.path.join(base,'mesa_t*.jpg'))]
for n in nums:
    im=Image.open(os.path.join(base,'mesa_t%s.jpg'%n)).convert('RGB').rotate(90,expand=True).resize((480,270),Image.LANCZOS)
    im.save(os.path.join(base,'vista_mesa_t%s.jpg'%n),quality=84,optimize=True);print('vista_mesa_t%s.jpg'%n)
