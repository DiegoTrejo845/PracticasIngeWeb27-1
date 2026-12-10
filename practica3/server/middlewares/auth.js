// Middlewares para proteger rutas, como el ejemplo del profesor: uno revisa que haya sesión
// (autenticación) y otro que el rol pueda usar la ruta (autorización). Van entre el path y
// el handler; cada uno llama next() para pasar al siguiente o responde y corta ahí.
import { authService } from '../services/authService.js';

// Leer el token del encabezado Authorization: Bearer <token>.
export function readToken(req) {
    const header = req.get('Authorization') || '';

    return header.startsWith('Bearer ') ? header.slice(7) : '';
}

// ¿Hay sesión? 401 si no hay token, si venció o si el usuario ya no existe.
export async function requireAuth(req, res, next) {
    try {
        const result = await authService.currentUser(readToken(req));

        if (result.error) {
            return res.status(401).json({
                success: false,
                message: 'Debes iniciar sesión.'
            });
        }

        req.user = result.user;   // las siguientes funciones ya saben quién es
        next();

    } catch (error) {
        next(error);   // lo atiende el manejador de errores de createApp.js
    }
}

// ¿Su rol puede usar la ruta? 403 si no. Se usa así: permitir('administrador')
export const permitir = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: `El rol ${req.user.role} no tiene permiso.`
        });
    }

    next();
};
