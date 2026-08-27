const User = require('../domain/user');


class RegisterUserUseCase {

    constructor(userRepository, hasher) {
        this.userRepository = userRepository;
        this.hasher = hasher;
    }

    async execute(userdata) {
        const { name, password, role } = userdata;
        const encryptedPassword = await this.hasher.hash(password);
        const newUser = new User(null, name, encryptedPassword, role, null)
        const savedUser = await this.userRepository.save(newUser)
        return savedUser
    }
}

module.exports = RegisterUserUseCase

