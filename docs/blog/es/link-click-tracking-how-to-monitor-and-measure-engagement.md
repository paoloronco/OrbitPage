# Seguimiento de clics en enlaces: cómo supervisar y medir la interacción

Descubre cómo funciona el seguimiento de clics en enlaces, desde las redirecciones hasta los parámetros UTM, y aprende a implementarlo con las herramientas de código abierto o gestionadas de OrbitPage.

OrbitPage · 2026-10-25 · Español

[Read on OrbitPage](<https://orbitpage.com/es-ES/blog/link-click-tracking-how-to-monitor-and-measure-engagement>) · [Browse the archive](<https://github.com/paoloronco/OrbitPage/tree/main/docs/blog>)

![Seguimiento de clics en enlaces: cómo supervisar y medir la interacción](<https://assets.rankbench.io/storage/v1/object/public/calendar-media/3cb5b730-062d-4cb9-9bfc-32a3e101f3a3/featured/link-click-tracking-how-to-monitor-and-measure-engagement-1792893177752.webp>)

Elige entre depender de analíticas opacas de terceros o implementar un sistema transparente de seguimiento de clics en enlaces que sea tuyo. Esta decisión determina si puedes ver el recorrido real de la audiencia o si solo ves cifras infladas y sin contexto. Para realizar un seguimiento eficaz, ve más allá del simple acortamiento de URL y utiliza un método que capture datos detallados, como las fuentes de referencia y los tipos de dispositivo, sin ralentizar la experiencia del usuario.

Implementa un puente de redirección para capturar datos de interacción y aprende a interpretar las diferencias entre los recuentos de clics únicos y brutos. Debes afrontar los obstáculos actuales en materia de privacidad, como la Protección contra el seguimiento de enlaces (LTP) y los bloqueadores de anuncios a nivel del navegador, ya que estos factores suelen distorsionar los informes. Este análisis te ayuda a elegir entre alojar por tu cuenta un núcleo de código abierto para obtener la máxima soberanía sobre los datos o usar servicios gestionados para desplegar enlaces de marca y alta conversión.

Usa estos datos para optimizar las páginas de destino según la distribución de dispositivos en tiempo real. Implementar estos protocolos de seguimiento garantiza que cada clic aporte información útil. Esto te permite perfeccionar las páginas de destino para el hardware y el software específicos que utiliza tu audiencia en 2026. Esta base técnica evita la pérdida de datos y garantiza que las métricas de interacción sigan siendo precisas a medida que evolucionan los estándares de privacidad.

**Conclusiones clave**

-   El seguimiento de enlaces funciona mediante redirecciones 301/302 o scripts basados en píxeles que registran un evento en el servidor antes de enviar al usuario a la URL final.
-   Las métricas de clics únicos difieren del total de clics; sistemas como Instantly registran un clic cuando un mismo contacto hace varios toques, pero varios clics cuando se trata de contactos únicos.
-   Alojar por tu cuenta un núcleo con licencia MIT permite mantener analíticas privadas, mientras que el alojamiento gestionado ofrece optimización asistida por IA y seguimiento con dominios personalizados.
-   Los datos específicos de cada dispositivo ayudan a identificar obstáculos, por ejemplo, cuando las altas tasas de clics en móviles se topan con páginas de destino diseñadas solo para ordenadores.

<a id="table-of-contents"></a>

## Índice

-   [El mecanismo del puente de redirección](<#the-mechanism-of-the-redirect-bridge>)
-   [Por qué difieren los clics únicos y los recuentos totales](<#why-unique-clicks-and-total-counts-diverge>)
-   [Cuando la configuración de privacidad y los bloqueadores de anuncios interrumpen el proceso](<#when-privacy-settings-and-ad-blockers-break-the-chain>)
-   [Alojar por tu cuenta el núcleo MIT para controlar los datos privados](<#self-hosting-the-mit-core-for-private-data-control>)
-   [El alojamiento gestionado simplifica la atribución de dominios personalizados](<#managed-hosting-simplifies-custom-domain-attribution>)
-   [Optimiza el destino según la distribución de dispositivos](<#optimize-the-destination-based-on-device-distribution>)
-   [Preguntas frecuentes](<#frequently-asked-questions>)
    -   [¿Cómo puedo hacer un seguimiento de cuántas veces se hace clic en un enlace?](<#how-can-i-track-how-many-times-a-link-is-clicked>)
    -   [¿Es ilegal el seguimiento web?](<#is-web-tracking-illegal>)
    -   [¿Cómo puedo hacer un seguimiento de los clics en enlaces?](<#how-can-i-track-link-clicks>)
    -   [¿Hay algún rastreador de ubicación gratuito que funcione mediante un enlace?](<#is-there-a-free-location-tracker-with-a-link>)
-   [Elige entre el control del alojamiento propio y la sencillez de los servicios gestionados](<#decide-between-self-hosted-control-and-managed-simplicity>)

<a id="the-mechanism-of-the-redirect-bridge"></a>

## El mecanismo del puente de redirección

Para implementar el seguimiento de clics en enlaces, sustituye la URL de destino directa por un enlace de seguimiento generado. Este enlace apunta a un puente de redirección, es decir, un servidor o script diseñado para interceptar la solicitud del usuario antes de reenviarlo a la página de destino final. Este paso intermedio es esencial para recopilar datos, ya que un hipervínculo estándar no ofrece visibilidad nativa sobre quién hizo clic ni cuándo ocurrió la acción una vez que el usuario abandona la plataforma de origen.

Cuando un usuario hace clic en un enlace de seguimiento, el navegador no carga de inmediato el contenido de destino. En su lugar, envía una solicitud al servidor de seguimiento. Este servidor funciona como un registrador de datos de alta velocidad. Recibe la solicitud entrante, reconoce el destino previsto asociado a ese ID de seguimiento específico y se prepara para registrar la interacción. Estos sistemas están optimizados para procesar las solicitudes casi al instante y garantizar que la capa de seguimiento no añada una latencia que pueda hacer que el usuario abandone la página antes de que se complete la redirección.

Durante esta pausa de una fracción de segundo, el script de seguimiento captura varios datos clave de los encabezados de la solicitud HTTP. Registra la dirección IP del usuario para estimar su ubicación geográfica, la hora exacta del clic y la URL de referencia, que indica el sitio o la plataforma donde se publicó el enlace. Para quienes quieran desplegar estos mecanismos en un entorno personalizable, [OrbitPage - creador de páginas de link-in-bio de código abierto](<https://orbitpage.com/es-ES>) ofrece un marco para gestionar estas interacciones. A continuación, estos datos registrados se almacenan en una base de datos para analizarlos más adelante y sirven de base para todas las métricas de interacción posteriores.

Una vez que los datos se han capturado correctamente, el servidor envía al navegador del usuario una orden de redirección, normalmente con un código de estado HTTP 302 o 301. Esta orden incluye la URL de destino final. A continuación, el navegador navega automáticamente a la página de destino. Desde la perspectiva del usuario, la transición se produce sin demora ni alteraciones visuales y, a menudo, pasa inadvertida. Esto proporciona al especialista en marketing un registro verificado del clic, que de otro modo permanecería invisible para las analíticas internas del sitio de destino hasta que el usuario llegara efectivamente.

<a id="why-unique-clicks-and-total-counts-diverge"></a>

## Por qué difieren los clics únicos y los recuentos totales

Para interpretar con precisión un panel de marketing, un profesional debe distinguir primero entre el volumen bruto de interacciones y el número real de personas que interactúan. El total de clics registra cada vez que se accede a un enlace, independientemente de quién lo haga. En cambio, las métricas de clics únicos aplican una lógica de deduplicación para identificar cuántas personas distintas interactuaron con el contenido. Centrarse en los clics únicos ofrece una visión más clara del alcance, mientras que los totales destacan la intensidad del interés o la frecuencia de las visitas recurrentes.

La lógica detrás de estas cifras depende de cómo el sistema de seguimiento identifica una «fuente». Por ejemplo, si [cinco clientes potenciales diferentes hacen clic una vez cada uno](<https://help.instantly.ai/en/articles/8030866-link-tracking>), el panel registrará cinco clics tanto en la columna de totales como en la de únicos. Sin embargo, los datos divergen cuando un mismo usuario interactúa varias veces con el mismo enlace. Si [un cliente potencial hace clic en el mismo enlace](<https://help.instantly.ai/en/articles/8030866-link-tracking>) tres veces, el sistema registrará tres clics totales, pero solo un clic único. Esta distinción evita que un grupo pequeño de usuarios muy activos infle el éxito percibido de una campaña de difusión amplia.

La lógica de seguimiento varía considerablemente entre distintas plataformas de software. La mayoría de los sistemas combinan cookies del navegador, direcciones IP o identificadores únicos de usuario para filtrar las acciones repetidas. Una plataforma puede restablecer el recuento de clics únicos cada 24 horas, o puede mantener un registro permanente de la identidad del usuario durante toda la campaña. Los usuarios deben consultar la documentación de su software específico para confirmar cómo gestiona la herramienta los «clics repetidos», ya que algunas herramientas empresariales ofrecen intervalos de deduplicación ajustables que pueden cambiar la forma en que se calculan las tasas de interacción.

Interpretar la diferencia entre estas dos cifras permite realizar ajustes estratégicos más precisos. Un total elevado junto con un recuento bajo de clics únicos sugiere que un público pequeño y comprometido consulta el contenido varias veces, lo que puede indicar la necesidad de más documentación técnica o de un ciclo de ventas más complejo. Por el contrario, cuando el recuento de clics únicos se aproxima al total, indica que el mensaje está llegando a un público amplio, pero no consigue generar visitas recurrentes. Supervisar esta diferencia ayuda a determinar si conviene centrarse en ampliar el alcance de la parte superior del embudo o en mejorar la profundidad de la interacción actual.

<a id="when-privacy-settings-and-ad-blockers-break-the-chain"></a>

## Cuando la configuración de privacidad y los bloqueadores de anuncios interrumpen el proceso

Supervisa cómo el software centrado en la privacidad y las restricciones de los sistemas operativos interfieren con el seguimiento de clics en enlaces. Navegadores como Brave y extensiones como uBlock Origin interceptan habitualmente las solicitudes a dominios de seguimiento conocidos. Esto impide que se activen las balizas basadas en JavaScript. Estas herramientas crean una barrera silenciosa entre la acción del usuario y tu panel de analíticas. A menudo, se produce un clic sin que aparezca ningún registro en el software de marketing porque el script nunca llega a cargarse.

Ten en cuenta la Protección de seguimiento de enlaces (Link Tracking Protection, LTP) de Apple, que modifica las URL para preservar el anonimato del usuario eliminando los identificadores únicos. Cuando un usuario hace clic en un enlace desde Mail, Messages o el modo de navegación privada de Safari, LTP elimina los parámetros de seguimiento identificables, en particular los que se usan para seguir a las personas en distintos sitios web, aunque suele dejar intactos los parámetros UTM estándar. La eliminación de estos parámetros rompe la conexión entre una sesión de usuario concreta y la fuente de marketing. Esto imposibilita la atribución granular, incluso si el clic agregado acaba registrándose.

Identifica las lagunas de seguimiento conciliando manualmente los registros del servidor con los informes de analíticas del lado del cliente. Usa los registros del servidor como fuente principal de información veraz. Estos registran todas las solicitudes directas dirigidas al host, incluida la dirección IP sin procesar y la marca de tiempo, aunque no llegue a ejecutarse un script de seguimiento en la página. Compara el número total de accesos únicos a una URL de redirección o página de destino específica, según los registros del servidor, con los «Clics totales» que informa tu plataforma del lado del cliente. Esta comparación revela la magnitud del «tráfico oscuro» causado por los bloqueadores.

Mitiga estas discrepancias dejando atrás los frágiles scripts del lado del cliente y adoptando una infraestructura que capture los datos en el momento de la redirección. Usa herramientas que se integren con los estándares de privacidad modernos para mantener la calidad de los datos en páginas de destino con mucho tráfico o en las biografías de redes sociales. Los profesionales que busquen una solución estable y completa para gestionar estos puntos de entrada pueden encontrar [OrbitPage - constructor abierto de páginas link-in-bio](<https://orbitpage.com/es-ES>) útil para mantener la visibilidad y respetar las decisiones de los usuarios. Establecer esta base de integridad de los datos es el primer paso para medir con precisión en un entorno donde el navegador ya no garantiza un flujo de datos completo.

<a id="self-hosting-the-mit-core-for-private-data-control"></a>

## Alojar por tu cuenta el núcleo MIT para controlar los datos privados

Los desarrolladores que deseen tener soberanía total sobre el seguimiento de clics en sus enlaces pueden desplegar el núcleo de OrbitPage directamente en sus propios servidores. Como el núcleo se distribuye bajo la licencia MIT, los equipos pueden inspeccionar el código fuente, verificar los métodos de recopilación de datos y asegurarse de que cada evento de clic se registre en su propia base de datos, en lugar de en la nube de un proveedor. Esta arquitectura pone a la organización al mando directo de la canalización de registro, lo que permite establecer políticas personalizadas de conservación de datos y acceder de inmediato a los registros sin procesar, sin la latencia ni las limitaciones que suelen encontrarse en las API de terceros.

Los servicios propietarios de enlaces en la biografía suelen funcionar como cajas negras, en las que el proveedor de la plataforma conserva la propiedad de los datos de interacción. En estos modelos alojados, el proveedor del servicio actúa como intermediario y recopila metadatos sobre agentes de usuario, direcciones IP y rutas de referencia para crear sus propios perfiles internos de audiencia. En cambio, alojar OrbitPage por cuenta propia garantiza que estos datos granulares de interacción nunca salgan de la infraestructura de la organización. Esto impide que terceros agregadores elaboren perfiles de la audiencia o moneticen los patrones de tráfico de una marca específica para sus propias investigaciones de la competencia o redes publicitarias.

Para implementar este control privado, los desarrolladores clonan el repositorio y configuran el entorno para que apunte a una base de datos local o en una nube privada. Esta configuración elimina el riesgo de filtraciones de datos, en las que el comportamiento de los usuarios queda registrado por scripts de seguimiento entre sitios asociados a plataformas gestionadas. Las organizaciones que necesiten comprender en profundidad cómo se trazan estas interacciones pueden consultar la [demostración del producto](<https://orbitpage.com/es-ES/demos>) para visualizar la relación entre la arquitectura de la página de destino y los datos resultantes del flujo de clics. Esta transparencia es esencial para cumplir con las normas, ya que poder demostrar exactamente dónde se almacenan los datos y quién tiene acceso a ellos es un requisito previo para muchas operaciones empresariales.

Mantener una instancia alojada por cuenta propia requiere un entorno de servidor dedicado y supervisión interna, pero elimina las tarifas recurrentes por clic o por usuario asociadas a muchos niveles de seguimiento prémium. Aunque OrbitPage ofrece opciones gestionadas, el núcleo de código abierto sigue siendo gratuito para modificarlo y alojarlo de forma independiente; los usuarios deben verificar las condiciones específicas de la licencia y los requisitos comunitarios actualizados en el sitio oficial del proyecto, ya que estos detalles pueden cambiar. Al gestionar internamente la infraestructura de seguimiento, la organización deja de ser consumidora de un servicio de medición y pasa a ser propietaria de su propia infraestructura analítica, lo que garantiza que el seguimiento de clics en enlaces siga siendo un activo privado.

<a id="managed-hosting-simplifies-custom-domain-attribution"></a>

## El alojamiento gestionado simplifica la atribución de dominios personalizados

Dirige tu dominio a una plataforma dedicada para evitar la administración manual de servidores y los obstáculos técnicos. El alojamiento gestionado permite configurar el seguimiento de clics en enlaces sin escribir código ni administrar la infraestructura de backend. Al trabajar en un entorno gestionado, un profesional del marketing puede sustituir las URL genéricas de terceros por enlaces de marca que utilizan su propio dominio. Este cambio garantiza que cada interacción registrada se atribuya directamente a la propiedad digital de la marca, y no a un servicio intermediario.

Genera confianza y fomenta la interacción mediante el uso de dominios personalizados que aporten coherencia visual. Las plataformas gestionadas modernas incluyen herramientas de edición basadas en IA que agilizan la creación y modificación de los metadatos de los enlaces. Estas herramientas sugieren estructuras óptimas para los segmentos de URL y ayudan a dar formato a la apariencia de los enlaces al compartirlos en redes sociales o aplicaciones de mensajería. Cuando un enlace refleja un nombre de marca reconocible y un destino claro, elimina la ambigüedad que suele hacer que los usuarios duden antes de hacer clic. Este aspecto profesional es esencial para mantener una identidad de marca coherente en distintos canales de marketing.

Mejora las tasas de clics sustituyendo los enlaces genéricos «cortos» por alternativas de marca. Una URL genérica suele parecer sospechosa o desechable, mientras que un enlace que usa un dominio personalizado indica que el contenido está verificado y es seguro. Los proveedores de alojamiento gestionado lo facilitan automatizando la generación de certificados SSL y garantizando que las redirecciones se produzcan de inmediato. Como la infraestructura está optimizada para ofrecer un buen rendimiento, la capa de seguimiento no introduce una latencia perceptible, lo que preserva la experiencia del usuario y permite recopilar datos esenciales de interacción.

Evalúa tus recursos técnicos para elegir entre un enfoque de alojamiento propio y un servicio gestionado. Aunque alojar por cuenta propia ofrece el máximo control sobre el código subyacente, el alojamiento gestionado prioriza la rapidez de lanzamiento y la facilidad de uso. Para los profesionales que necesitan un seguimiento fiable de clics en enlaces sin la carga del mantenimiento, la opción gestionada ofrece una solución llave en mano que incluye actualizaciones de seguridad y mejoras de la plataforma como parte del servicio.

| Característica | Núcleo MIT alojado por cuenta propia | Alojamiento gestionado de OrbitPage |
| --- | --- | --- |
| Configuración de DNS | Se requiere configuración manual y asignación del servidor | Configuración guiada con validación automática |
| Gestión de SSL | El usuario debe instalar y renovar los certificados | Se incluyen el aprovisionamiento y la renovación automáticos |
| Interfaz y edición | Panel de control funcional estándar | Edición basada en IA y personalización de marca |
| Asistencia técnica | Foros de la comunidad y documentación | Equipo de asistencia dedicado para resolver problemas |

Consulta la página de precios actual del proveedor para conocer los detalles más recientes de los planes y las funciones incluidas, ya que pueden cambiar.

<a id="optimize-the-destination-based-on-device-distribution"></a>

## Optimiza el destino según la distribución de dispositivos

Los datos de seguimiento de enlaces proporcionan las pruebas necesarias para adaptar una página de destino al comportamiento real de la audiencia. En lugar de suponer cómo interactúan los usuarios con un enlace, los profesionales deben analizar el informe de distribución por dispositivo para identificar si el tráfico procede principalmente de teléfonos inteligentes, tabletas u ordenadores de escritorio. Esta distribución determina los requisitos técnicos del destino. Si el software de seguimiento revela una discrepancia entre el dispositivo del usuario y el diseño de la página, la empresa debe reorientar su estrategia web para garantizar que el destino funcione para la mayoría de sus visitantes.

La urgencia de esta optimización queda clara al observar patrones de tráfico específicos. Por ejemplo, una campaña podría registrar [un gran volumen de clics desde dispositivos móviles](<https://bitly.com/blog/tracking-link/>) cuando el 80 % de la audiencia utiliza un dispositivo móvil. Si ese enlace dirige a los usuarios a un sitio antiguo de escritorio con texto pequeño y navegación no adaptable, esa fricción provoca abandonos inmediatos. El seguimiento del tipo de dispositivo permite a los profesionales del marketing ver exactamente dónde se produce la caída, lo que demuestra que una audiencia predominantemente móvil necesita una interfaz diseñada primero para móviles para completar una conversión.

Para evitar altas tasas de rebote, utiliza la información obtenida del seguimiento de enlaces para implementar un diseño adaptable o redireccionamientos específicos para cada dispositivo. Cuando los datos muestran una presencia significativa de usuarios de escritorio, la página puede incluir elementos visuales más complejos y diseños con varias columnas. Sin embargo, si los datos muestran una tendencia hacia los dispositivos móviles, el destino debe priorizar tiempos de carga rápidos, desplazamiento vertical y botones fáciles de pulsar con el pulgar. Al reaccionar a los datos del dispositivo en tiempo real, una empresa garantiza que la experiencia del usuario se mantenga en consonancia con el dispositivo que el cliente eligió para su interacción inicial.

Elegir las herramientas adecuadas para conectar el seguimiento con la creación de páginas es un paso fundamental para mejorar la eficiencia. Los profesionales que deseen integrar estos flujos de trabajo deberían consultar [las funciones del creador de páginas y la presentación del producto](<https://orbitpage.com/es-ES/product>) para profundizar en cómo crear y publicar páginas de destino optimizadas. En el competitivo entorno de 2026, utilizar el seguimiento de enlaces para ajustar la proporción entre dispositivos móviles y de escritorio ya no es opcional; es un requisito fundamental para mantener una alta interacción y reducir el costo de adquisición de clientes.

<a id="frequently-asked-questions"></a>

## Preguntas frecuentes

<a id="how-can-i-track-how-many-times-a-link-is-clicked"></a>

### ¿Cómo puedo hacer un seguimiento de cuántas veces se hace clic en un enlace?

Utiliza una plataforma de gestión de enlaces o un script de redireccionamiento alojado en tu propio servidor para generar URL de seguimiento únicas para tus campañas. Estas herramientas registran una entrada en la base de datos cada vez que se activa el puente de redireccionamiento, antes de reenviar al usuario al destino. Asegúrate de que tu sistema de seguimiento admita protocolos SSL modernos para evitar que los navegadores bloqueen el redireccionamiento por considerarlo un riesgo de seguridad.

<a id="is-web-tracking-illegal"></a>

### ¿Es ilegal el seguimiento web?

El seguimiento web es legal siempre que cumplas las leyes regionales de privacidad de datos, como el RGPD, la CCPA o la Directiva sobre privacidad y comunicaciones electrónicas. Debes actuar con transparencia y revelar las prácticas de seguimiento en tu política de privacidad, además de obtener el consentimiento de los usuarios cuando sea necesario. Verifica que la configuración de conservación de datos se ajuste a las normas legales vigentes para la ubicación específica de tu público objetivo.

<a id="how-can-i-track-link-clicks"></a>

### ¿Cómo puedo hacer un seguimiento de los clics en enlaces?

Implementa parámetros UTM para las plataformas de analítica o utiliza acortadores de enlaces especializados que ofrezcan informes en tiempo real en un panel de control para tus URL. Aunque los puentes de redireccionamiento proporcionan recuentos de clics inmediatos, las etiquetas UTM te permiten supervisar el comportamiento posterior al clic y las conversiones en tu plataforma de analítica principal. Utilizar ambos métodos garantiza que captures tanto la interacción inicial como el valor posterior de ese tráfico.

<a id="is-there-a-free-location-tracker-with-a-link"></a>

### ¿Hay algún rastreador de ubicación gratuito que funcione mediante un enlace?

Varios servicios gratuitos para acortar enlaces proporcionan datos geográficos básicos mediante el análisis de la dirección IP del usuario durante el proceso de redireccionamiento. Herramientas como Bitly o TinyURL ofrecen informes generales por país o ciudad en sus planes gratuitos, cotejando los encabezados IP. Ten en cuenta que estas estimaciones de ubicación pierden precisión cuando los usuarios utilizan VPN o servicios proxy para ocultar su origen.

<a id="decide-between-self-hosted-control-and-managed-simplicity"></a>

## Elige entre el control del alojamiento propio y la sencillez de los servicios gestionados

Antes de finalizar tu estrategia de seguimiento de clics en enlaces, debes hacer coincidir tus capacidades técnicas internas con tus objetivos de soberanía de datos a largo plazo. Sigue el proceso que se indica a continuación para determinar qué arquitectura se ajusta a tus objetivos específicos de interacción.

1.  **Audita tus recursos técnicos**, y determina si tu equipo interno tiene capacidad para gestionar la seguridad del servidor y las actualizaciones manuales de un núcleo MIT alojado en tus propios servidores.
2.  **Define tus requisitos de privacidad**, y establece si las normas de tu sector exigen que mantengas todos los datos de clics propios completamente fuera de servidores en la nube de terceros.
3.  **Evalúa tus necesidades de volumen**, calculando el total de redireccionamientos mensuales que debe gestionar tu infraestructura para garantizar una latencia nula durante los picos de tráfico de las campañas.
4.  **Identifica las integraciones necesarias**, y enumera todos los CRM, proveedores de servicios de correo electrónico o plataformas de analítica que deban recibir tus datos de clics en tiempo real mediante una API.
5.  **Evalúa la complejidad de la atribución**, y decide si tu flujo de trabajo requiere asignar dominios personalizados a varias marcas distintas para mantener la confianza de los usuarios en el puente de redireccionamiento.

Aunque el seguimiento de clics en enlaces proporciona los datos necesarios para optimizar tu embudo, la infraestructura nunca debe convertirse en un cuello de botella para tus iniciativas de marketing. Si prefieres una solución gestionada que integre directamente esta información en tu flujo de trabajo, utiliza [OrbitPage](<https://orbitpage.com/es-ES>) para lanzar páginas de destino optimizadas que capturen y midan la interacción automáticamente.

## Crea la página antes de elegir el plan.

Empieza con un espacio de trabajo gratuito gestionado o examina la aplicación con licencia MIT.

[Empieza gratis](<https://orbitpage.com/es-ES/signup>) · [Explora el código abierto](<https://orbitpage.com/es-ES/open-source>)
